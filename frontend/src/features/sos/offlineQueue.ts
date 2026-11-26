import { apiRequest } from "@/services/api";
import type { SOSEvent, SOSLocation } from "@/types/sos";

const QUEUE_KEY = "abhaya_offline_sos_queue_v1";

export interface QueuedSOSAction {
  id: string;
  kind: "CREATE_SOS" | "LOCATION_UPDATE";
  sos_id?: string;
  payload: Record<string, unknown>;
  queued_at: string;
}

export function getQueuedSOSActions(): QueuedSOSAction[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(QUEUE_KEY);
    return raw ? (JSON.parse(raw) as QueuedSOSAction[]) : [];
  } catch {
    return [];
  }
}

export function enqueueSOSAction(action: Omit<QueuedSOSAction, "id" | "queued_at">): QueuedSOSAction[] {
  const current = getQueuedSOSActions();
  const next: QueuedSOSAction[] = [
    ...current,
    {
      ...action,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      queued_at: new Date().toISOString(),
    },
  ];
  if (typeof window !== "undefined") {
    window.localStorage.setItem(QUEUE_KEY, JSON.stringify(next));
  }
  return next;
}

export async function flushQueuedSOSActions(accessToken: string): Promise<number> {
  const queue = getQueuedSOSActions();
  if (!queue.length) return 0;

  let synced = 0;
  let activeSosId: string | undefined;
  const remaining: QueuedSOSAction[] = [];

  for (const item of queue) {
    try {
      if (item.kind === "CREATE_SOS") {
        const created = await apiRequest<SOSEvent>(
          "/sos",
          { method: "POST", body: JSON.stringify(item.payload) },
          accessToken
        );
        activeSosId = created.id;
        synced += 1;
      } else if (item.kind === "LOCATION_UPDATE") {
        const targetId = item.sos_id ?? activeSosId;
        if (!targetId) {
          remaining.push(item);
          continue;
        }
        await apiRequest<SOSLocation>(
          `/sos/${targetId}/locations`,
          { method: "POST", body: JSON.stringify(item.payload) },
          accessToken
        );
        synced += 1;
      }
    } catch {
      remaining.push(item);
    }
  }

  if (typeof window !== "undefined") {
    window.localStorage.setItem(QUEUE_KEY, JSON.stringify(remaining));
  }
  return synced;
}
