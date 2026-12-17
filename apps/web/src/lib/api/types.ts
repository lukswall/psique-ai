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

export type AssessmentInstrumentCode = "vineland3" | "rias2" | "ravlt";

export type VinelandForm =
  | "interview_comprehensive"
  | "interview_domains"
  | "parent_caregiver_comprehensive"
  | "parent_caregiver_domains"
  | "teacher_comprehensive"
  | "teacher_domains";

export type VinelandSubdomainCode =
  | "communication_receptive"
  | "communication_expressive"
  | "communication_written"
  | "daily_living_personal"
  | "daily_living_domestic"
  | "daily_living_community"
  | "socialization_interpersonal"
  | "socialization_play_leisure"
  | "socialization_coping"
  | "motor_gross"
  | "motor_fine";

export type VinelandDomainCode = "communication" | "daily_living" | "socialization" | "motor";

export type Rias2Form = "full_battery";

export type Rias2SubtestCode =
  | "verbal_reasoning"
  | "guess_what"
  | "odd_item_out"
  | "what_is_missing"
  | "verbal_memory"
  | "nonverbal_memory"
  | "speeded_processing_verbal"
  | "speeded_processing_nonverbal";

export type Rias2IndexCode = "cix" | "vix" | "nix" | "cmx" | "spi";

export type RavltForm = "full_form";

export type RavltIndicatorCode =
  | "a1"
  | "a2"
  | "a3"
  | "a4"
  | "a5"
  | "b1"
  | "a6"
  | "a7"
  | "r"
  | "total"
  | "alt"
  | "ve"
  | "ip"
  | "ir";

export interface AssessmentScoringTrace {
  basal_start: number;
  basal_end: number;
  ceiling_start: number;
  ceiling_end: number;
  raw_score: number;
}

export interface AssessmentSubdomain {
  code: VinelandSubdomainCode;
  raw_score: number;
  v_scale: number;
  scoring_method: "manual" | "items";
  item_scores: number[];
  age_equivalent: string | null;
  gsv: number | null;
  scoring_trace: AssessmentScoringTrace | null;
}

export interface AssessmentStandardScore {
  standard_score: number;
  percentile: number | null;
  ci_level: number | null;
  ci_lower: number | null;
  ci_upper: number | null;
}

export interface AssessmentDomainScore extends AssessmentStandardScore {
  code: VinelandDomainCode;
}

export interface AssessmentMaladaptive {
  internalizing_v: number | null;
  externalizing_v: number | null;
  critical_items: string;
}

export interface Rias2SubtestScore {
  code: Rias2SubtestCode;
  raw_score: number;
  t_score: number;
}

export interface Rias2IndexScore extends AssessmentStandardScore {
  code: Rias2IndexCode;
}

export interface RavltScores {
  a1: number;
  a2: number;
  a3: number;
  a4: number;
  a5: number;
  b1: number;
  a6: number;
  a7: number;
  r: number;
  recognition_hits: number | null;
}

export type RavltIndicatorStatus = "ok" | "not_calculable" | "norm_unavailable";

export interface RavltIndicatorResult {
  code: RavltIndicatorCode;
  label: string;
  full_name: string | null;
  cognitive_function: string | null;
  score: number | null;
  percentile: string | null;
  classification: string | null;
  status: RavltIndicatorStatus;
  note: string | null;
}

export interface RavltChartPoint {
  code: RavltIndicatorCode;
  label: string;
  expected: number | null;
  minimum: number | null;
}

export interface RavltChartReference {
  points: RavltChartPoint[];
  note: string;
}

export interface VinelandAssessmentContentInput {
  instrument_code: "vineland3";
  form: VinelandForm;
  instrument_version: string;
  respondent: string;
  application_date: string;
  subdomains: Array<Omit<AssessmentSubdomain, "scoring_trace">>;
  domains: AssessmentDomainScore[];
  abc: AssessmentStandardScore;
  maladaptive: AssessmentMaladaptive;
  interpretation: string;
  conversion_verified: boolean;
}

export interface Rias2AssessmentContentInput {
  instrument_code: "rias2";
  form: Rias2Form;
  instrument_version: string;
  respondent: string;
  application_date: string;
  subtests: Rias2SubtestScore[];
  indexes: Rias2IndexScore[];
  interpretation: string;
  conversion_verified: boolean;
}

export interface RavltAssessmentContentInput {
  instrument_code: "ravlt";
  form: RavltForm;
  instrument_version: string;
  respondent: string;
  application_date: string;
  scores: RavltScores;
  interpretation: string;
  conversion_verified: boolean;
}

export type AssessmentContentInput =
  VinelandAssessmentContentInput | Rias2AssessmentContentInput | RavltAssessmentContentInput;

export interface VinelandAssessmentContent extends Omit<
  VinelandAssessmentContentInput,
  "subdomains"
> {
  subdomains: AssessmentSubdomain[];
  age_at_application: string;
  age_years: number;
  age_in_months: number;
}

export interface Rias2AssessmentContent extends Rias2AssessmentContentInput {
  age_at_application: string;
  age_years: number;
  age_in_months: number;
}

export interface RavltAssessmentContent extends RavltAssessmentContentInput {
  age_at_application: string;
  age_years: number;
  age_in_months: number;
  age_band_code: string;
  age_band_label: string;
  norm_version: string;
  norm_source: string;
  norms_checksum: string;
  indicators: RavltIndicatorResult[];
  chart: RavltChartReference;
  warnings: string[];
}

export type AssessmentContent =
  VinelandAssessmentContent | Rias2AssessmentContent | RavltAssessmentContent;

export interface AssessmentCreatePayload {
  patient_id: string;
  content: AssessmentContentInput;
}

export interface AssessmentSummary {
  id: string;
  patient_id: string;
  patient_name: string;
  instrument_code: AssessmentInstrumentCode;
  instrument_name: string;
  form: string;
  application_date: string;
  age_at_application: string;
  primary_score: number;
  primary_score_label: string;
  created_at: string;
}

export interface AssessmentDetail extends AssessmentSummary {
  instrument_version: string;
  respondent: string;
  content: AssessmentContent;
  content_hash: string;
}
