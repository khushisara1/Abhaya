export interface SOSLocation {
  id: number;
  sos_event_id: string;
  latitude: number;
  longitude: number;
  accuracy_m: number | null;
  battery_level: number | null;
  recorded_at: string;
}

export interface SOSUserBrief {
  id: string;
  full_name: string;
  email: string;
  phone_e164: string | null;
}

export interface SOSNotificationSummary {
  total_guardians: number;
  status?: "queued";
  whatsapp_sent?: number;
  whatsapp_failed?: number;
  whatsapp_unconfigured?: number;
  whatsapp_skipped_no_phone?: number;
}

export interface SOSEvent {
  id: string;
  user_id: string;
  trigger_type: "MANUAL" | "ACOUSTIC" | "WHATSAPP";
  status: "ACTIVE" | "CANCELLED" | "RESOLVED";
  battery_level: number | null;
  notes: string | null;
  started_at: string;
  resolved_at: string | null;
  user: SOSUserBrief | null;
  latest_location: SOSLocation | null;
  notification_summary?: SOSNotificationSummary | null;
}

export interface SOSActiveListResponse {
  my_active_sos: SOSEvent | null;
  guardian_active_alerts: SOSEvent[];
}
