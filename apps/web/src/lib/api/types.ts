export type Role = "owner" | "admin" | "psychologist";
export type MemberStatus = "active" | "suspended" | "removed";

export interface UserProfile {
  id: string;
  email: string;
  full_name: string | null;
  crp_number: string | null;
  crp_uf: string | null;
  status: string;
  has_crp: boolean;
}

export interface MembershipSummary {
  organization_id: string;
  organization_name: string;
  organization_slug: string;
  role: Role;
  status: string;
}

export interface PendingInviteSummary {
  id: string;
  organization_id: string;
  organization_name: string;
  role: Role;
  expires_at: string;
}

export interface MeResponse {
  user: UserProfile | null;
  memberships: MembershipSummary[];
  pending_invites: PendingInviteSummary[];
  needs_onboarding: boolean;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  status: string;
}

export interface Member {
  user_id: string;
  email: string;
  full_name: string | null;
  role: Role;
  status: string;
  crp_number: string | null;
  crp_uf: string | null;
}

export interface Invite {
  id: string;
  email: string;
  role: Role;
  expires_at: string;
  created_at: string;
  invite_url: string | null;
  email_sent: boolean;
  existing_user: boolean;
}

export interface InviteAcceptResponse {
  organization_id: string;
  role: Role;
}

export interface ApiErrorDetail {
  field: string;
  message: string;
}
