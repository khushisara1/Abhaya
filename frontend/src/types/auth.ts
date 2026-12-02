export interface UserSummary {
  id: string;
  full_name: string;
  email: string;
  phone_e164: string | null;
  role: string;
  preferred_lang: string;
  is_active: boolean;
  is_email_verified: boolean;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: UserSummary;
}

export interface GuardianUserInfo {
  id: string;
  full_name: string;
  email: string;
  phone_e164: string | null;
}

export interface GuardianLink {
  id: string;
  user_id: string;
  guardian_user_id: string;
  status: "PENDING" | "ACCEPTED" | "REVOKED";
  can_view_live_location: boolean;
  created_at: string;
  user: GuardianUserInfo | null;
  guardian_user: GuardianUserInfo | null;
}

export interface GuardianListResponse {
  my_guardians: GuardianLink[];
  protecting_users: GuardianLink[];
}
