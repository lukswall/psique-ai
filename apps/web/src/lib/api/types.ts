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

export interface Consent {
  id: string;
  type: string;
  version: string;
  granted_at: string;
  revoked_at: string | null;
}

export interface Patient {
  id: string;
  full_name: string;
  birth_date: string;
  email: string | null;
  phone: string | null;
  status: string;
  created_at: string;
  active_consent: Consent | null;
}

export interface ClinicalCase {
  id: string;
  patient_id: string;
  patient_name: string;
  title: string;
  status: string;
  opened_at: string;
  closed_at: string | null;
  created_at: string;
  document_count: number;
}

export interface DocumentTemplate {
  id: string;
  code: string;
  name: string;
  document_type: string;
  version: number;
  is_system: boolean;
}

export interface DocumentSections {
  motivo: string;
  procedimentos: string;
  resultados: string;
  interpretacao: string;
  conclusao: string;
  referencias: string;
}

export interface DocumentContent {
  patient: { full_name: string; birth_date: string };
  professional: { full_name: string; crp: string };
  sections: DocumentSections;
  place: string;
  date: string;
}

export interface DocumentVersion {
  version_no: number;
  content: DocumentContent;
  content_hash: string;
  created_at: string;
}

export interface ClinicalDocumentSummary {
  id: string;
  case_id: string;
  case_title: string;
  patient_name: string;
  template_code: string;
  reference_code: string;
  title: string;
  document_type: string;
  status: string;
  current_version_no: number;
  created_at: string;
  updated_at: string;
}

export interface ClinicalDocument extends ClinicalDocumentSummary {
  current_version: DocumentVersion;
}

export interface ApiErrorDetail {
  field: string;
  message: string;
}
