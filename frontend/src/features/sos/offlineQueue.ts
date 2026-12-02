import { ApiError, apiRequest } from "../../services/api";
import type { SOSEvent, SOSLocation } from "../../types/sos";

const QUEUE_KEY = "abhaya_offline_sos_queue_v1";
export const MAX_QUEUE_RETRIES = 3;

export interface QueuedSOSAction {
  id: string;
  event_id: string;
  kind: "CREATE_SOS" | "LOCATION_UPDATE";
  sos_id?: string;
  payload: Record<string, unknown>;
  queued_at: string;
  attempts: number;
  status: "queued" | "failed";
  last_error?: string;
}

export interface FlushQueueResult {
  synced: number;
  failed: number;
  remaining: QueuedSOSAction[];
}

function createEventId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `evt-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function readQueue(): QueuedSOSAction[] {
  if (typeof window === "undefined" || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Array<Partial<QueuedSOSAction>>;
    return parsed.map((item) => ({
      id: item.id ?? createEventId(),
      event_id: item.event_id ?? item.id ?? createEventId(),
      kind: item.kind === "LOCATION_UPDATE" ? "LOCATION_UPDATE" : "CREATE_SOS",
      sos_id: item.sos_id,
      payload: item.payload ?? {},
      queued_at: item.queued_at ?? new Date(0).toISOString(),
      attempts: typeof item.attempts === "number" ? item.attempts : 0,
      status: item.status === "failed" ? "failed" : "queued",
      last_error: item.last_error,
    }));
  } catch {
    return [];
  }
}

function writeQueue(items: QueuedSOSAction[]): void {
  if (typeof window !== "undefined" && window.localStorage) {
    window.localStorage.setItem(QUEUE_KEY, JSON.stringify(items));
  }
}

export function getQueuedSOSActions(): QueuedSOSAction[] {
  return readQueue().sort((a, b) => a.queued_at.localeCompare(b.queued_at));
}

export function enqueueSOSAction(
  action: Omit<QueuedSOSAction, "id" | "event_id" | "queued_at" | "attempts" | "status"> & {
    event_id?: string;
    queued_at?: string;
  }
): QueuedSOSAction[] {
  const current = getQueuedSOSActions();
  const eventId = action.event_id ?? createEventId();
  const next: QueuedSOSAction[] = [
    ...current,
    {
      ...action,
      id: eventId,
      event_id: eventId,
      queued_at: action.queued_at ?? new Date().toISOString(),
      attempts: 0,
      status: "queued" as const,
    },
  ].sort((a, b) => a.queued_at.localeCompare(b.queued_at));
  writeQueue(next);
  return next;
}

export function cancelQueuedSOSAction(actionId: string): QueuedSOSAction[] {
  const next = getQueuedSOSActions().filter((item) => item.id !== actionId);
  writeQueue(next);
  return next;
}

export function retryFailedSOSActions(): QueuedSOSAction[] {
  const next = getQueuedSOSActions().map((item) =>
    item.status === "failed"
      ? { ...item, status: "queued" as const, attempts: 0, last_error: undefined }
      : item
  );
  writeQueue(next);
  return next;
}

function isNonRetryableError(err: unknown): boolean {
  return err instanceof ApiError && err.status >= 400 && err.status < 500 && err.status !== 408 && err.status !== 429;
}

export async function flushQueuedSOSActions(accessToken: string): Promise<FlushQueueResult> {
  const queue = getQueuedSOSActions();
  if (!queue.length) {
    return { synced: 0, failed: 0, remaining: [] };
  }

  let synced = 0;
  let failed = 0;
  let activeSosId: string | undefined;
  const remaining: QueuedSOSAction[] = [];

  for (const item of queue) {
    if (item.status === "failed") {
      remaining.push(item);
      continue;
    }

    try {
      if (item.kind === "CREATE_SOS") {
        const created = await apiRequest<SOSEvent>(
          "/sos",
          {
            method: "POST",
            body: JSON.stringify({ ...item.payload, event_id: item.event_id }),
          },
          accessToken
        );
        activeSosId = created.id;
        synced += 1;
      } else if (item.kind === "LOCATION_UPDATE") {
        const targetId = item.sos_id ?? activeSosId;
        if (!targetId) {
          const nextAttempts = item.attempts + 1;
          const isFailed = nextAttempts >= MAX_QUEUE_RETRIES;
          if (isFailed) failed += 1;
          remaining.push({
            ...item,
            attempts: nextAttempts,
            status: isFailed ? "failed" : "queued",
            last_error: "No active SOS event available for queued location update.",
          });
          continue;
        }
        await apiRequest<SOSLocation>(
          `/sos/${targetId}/locations`,
          {
            method: "POST",
            body: JSON.stringify({ ...item.payload, event_id: item.event_id }),
          },
          accessToken
        );
        synced += 1;
      }
    } catch (err) {
      const nextAttempts = item.attempts + 1;
      const errMsg = err instanceof Error ? err.message : "Network error during sync.";
      const exhausted = isNonRetryableError(err) || nextAttempts >= MAX_QUEUE_RETRIES;
      if (exhausted) {
        failed += 1;
      }
      remaining.push({
        ...item,
        attempts: nextAttempts,
        status: exhausted ? "failed" : "queued",
        last_error: errMsg,
      });
    }
  }

  writeQueue(remaining);
  return { synced, failed, remaining };
}
