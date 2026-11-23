export type LangCode = 'ml' | 'hi' | 'bn' | 'or' | 'as' | 'en';
export type UserRole = 'hirer' | 'worker' | 'admin';
export type HirerType = 'homeowner' | 'farmer' | 'shop' | 'contractor';
export type SkillKey =
  | 'mason'
  | 'painter'
  | 'plumber'
  | 'electrician'
  | 'coconut_climber'
  | 'farmhand'
  | 'helper';

export type DistrictName =
  | 'Thiruvananthapuram'
  | 'Kollam'
  | 'Pathanamthitta'
  | 'Alappuzha'
  | 'Kottayam'
  | 'Idukki'
  | 'Ernakulam'
  | 'Thrissur'
  | 'Palakkad'
  | 'Malappuram'
  | 'Kozhikode'
  | 'Wayanad'
  | 'Kannur'
  | 'Kasaragod';

export type PerkKey = 'food' | 'stay' | 'transport';
export type ReviewTag = 'punctual' | 'skilled' | 'polite' | 'hardworking' | 'reliable';

export type ComplaintCategory =
  | 'unpaid_wages'
  | 'partial_payment'
  | 'harassment'
  | 'unsafe_conditions'
  | 'fake_job'
  | 'wrong_wage'
  | 'work_mismatch'
  | 'other';

export type ComplaintStatus =
  | 'submitted'
  | 'delivered'
  | 'acknowledged'
  | 'under_review'
  | 'response_submitted'
  | 'resolved'
  | 'escalated';

export type NotificationType =
  | 'new_complaint'
  | 'worker_replied'
  | 'complaint_escalated'
  | 'complaint_submitted'
  | 'complaint_delivered'
  | 'complaint_acknowledged'
  | 'hirer_responded'
  | 'status_changed'
  | 'complaint_resolved'
  | 'info';

export interface User {
  id: number;
  name: string;
  phone: string;
  password_hash: string;
  role: UserRole;
  hirer_type?: HirerType;
  preferred_lang: LangCode;
  district: DistrictName;
  created_at: string;
}

export interface Job {
  id: number;
  hirer_id: number;
  skill_key: SkillKey;
  district: DistrictName;
  site_area?: string;
  full_address?: string;
  landmark?: string;
  latitude?: number | null;
  longitude?: number | null;
  work_note?: string;
  work_date?: string;
  daily_wage: number;
  workers_needed: number;
  perks: PerkKey[];
  fair_wage_badge: boolean;
  status: 'open' | 'accepted' | 'completed';
  created_at: string;
}

export interface DistrictJobCount {
  district: DistrictName;
  openCount: number;
}

export interface ActiveHirerSummary {
  hirer_id: number;
  hirer_name: string;
  hirer_type?: HirerType;
  district: DistrictName;
  openJobCount: number;
  skillKeys: SkillKey[];
}

export interface Application {
  id: number;
  job_id: number;
  worker_id: number;
  status: 'applied' | 'accepted' | 'rejected' | 'completed';
  created_at: string;
}

export interface WorkerProfile {
  userId: number;
  skills: SkillKey[];
  homeState: string;
  availableToday: boolean;
  averageRating: number;
  totalRatings: number;
  ratingBreakdown: Record<1 | 2 | 3 | 4 | 5, number>;
  topTags: ReviewTag[];
}

export interface ConfirmationCard {
  id: string;
  jobId: number;
  applicationId: number;
  hirerId: number;
  workerId: number;
  hirerLang: LangCode;
  workerLang: LangCode;
  skillKey: SkillKey;
  district: DistrictName;
  siteArea?: string;
  agreedWage: number;
  paymentMode: 'direct_cash_or_upi';
  workDate: string;
  perks: PerkKey[];
  createdAt: string;
}

export interface WorkerReview {
  id: string;
  jobId: number;
  applicationId: number;
  hirerId: number;
  hirerName: string;
  workerId: number;
  rating: number;
  tags: ReviewTag[];
  comment?: string;
  paymentSettledConfirmed: boolean;
  createdAt: string;
}

export interface EnrichedJob extends Job {
  hirer_name: string;
  hirer_type?: HirerType;
  hirer_lang: LangCode;
  applicant_count: number;
  accepted_count: number;
  user_applied: boolean;
  distance_km?: number | null;
}

export interface EnrichedApplicant extends Application {
  worker_name: string;
  worker_phone: string;
  worker_lang: LangCode;
  worker_district: DistrictName;
  workerProfile: WorkerProfile;
  confirmationCard: ConfirmationCard | null;
  reviewed: boolean;
}

export interface HirerJobWithApplicants extends Job {
  accepted_count: number;
  applicants: EnrichedApplicant[];
}

export interface WorkerApplicationDetail extends Application {
  skill_key: SkillKey;
  district: DistrictName;
  site_area?: string;
  full_address?: string;
  landmark?: string;
  latitude?: number | null;
  longitude?: number | null;
  work_note?: string;
  work_date?: string;
  daily_wage: number;
  workers_needed: number;
  perks: PerkKey[];
  fair_wage_badge: boolean;
  job_status: 'open' | 'accepted' | 'completed';
  hirer_name: string;
  hirer_type?: HirerType;
  hirer_phone: string;
  hirer_lang: LangCode;
  confirmationCard: ConfirmationCard | null;
}

export interface Complaint {
  id: number;
  complaint_code: string;
  worker_id: number;
  hirer_id: number;
  job_id: number;
  application_id: number;
  category: ComplaintCategory;
  description: string;
  expected_resolution: string;
  evidence_url?: string;
  evidence_name?: string;
  evidence_type?: string;
  anonymous_display: boolean;
  status: ComplaintStatus;
  resolution_notes?: string;
  admin_notes?: string;
  idempotency_key?: string;
  created_at: string;
  updated_at: string;
}

export interface ComplaintResponse {
  id: number;
  complaint_id: number;
  sender_id: number | null;
  sender_role: UserRole;
  sender_name: string;
  response_type: 'message' | 'info_request' | 'additional_info' | 'admin_note' | 'resolution';
  message: string;
  created_at: string;
}

export interface ComplaintStatusHistory {
  id: number;
  complaint_id: number;
  old_status: ComplaintStatus | null;
  new_status: ComplaintStatus;
  changed_by: number;
  changed_by_role: UserRole;
  changed_by_name: string;
  remarks: string;
  created_at: string;
}

export interface EnrichedComplaint extends Omit<Complaint, 'worker_id'> {
  worker_id: number | null;
  skill_key: SkillKey;
  district: DistrictName;
  site_area?: string;
  daily_wage: number;
  work_date?: string;
  hirer_name: string;
  hirer_type?: HirerType;
  worker_name: string;
  worker_phone?: string;
  hirer_phone?: string;
  responses: ComplaintResponse[];
  history: ComplaintStatusHistory[];
}

export interface AppNotification {
  id: number;
  recipient_id: number;
  complaint_id: number | null;
  title: string;
  message: string;
  notification_type: NotificationType;
  is_read: boolean;
  created_at: string;
}

// ---------------------------------------------------------------------------
// Firebase Authentication & Real-Time Firestore Messaging Types
// ---------------------------------------------------------------------------
export type ChatUserRole = 'hirer' | 'worker';

export interface FirebaseChatProfile {
  uid: string;
  name: string;
  role: ChatUserRole;
  profileImage: string;
  phone: string;
  location: string;
  skills?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DirectoryProfile {
  uid: string;
  name: string;
  role: ChatUserRole;
  profileImage: string;
  location: string;
  skills: string;
  updatedAt?: unknown;
}

export interface FirestoreJobItem {
  jobId: string;
  hirerUid: string;
  hirerName: string;
  hirerImage: string;
  skillKey: SkillKey;
  district: DistrictName;
  siteArea: string;
  dailyWage: number;
  workDate: string;
  status: 'open' | 'accepted' | 'completed';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FirestoreApplicationItem {
  applicationId: string;
  jobId: string;
  hirerUid: string;
  workerUid: string;
  participants: [string, string];
  workerName: string;
  workerImage: string;
  workerLocation: string;
  skillKey: string;
  jobDistrict: string;
  dailyWage: number;
  status: 'applied' | 'accepted' | 'rejected' | 'completed';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChatConversation {
  conversationId: string;
  participants: [string, string];
  hirerId: string;
  workerId: string;
  hirerName: string;
  hirerImage: string;
  workerName: string;
  workerImage: string;
  jobId: string;
  jobTitle: string;
  lastMessage: string;
  lastSenderId: string;
  lastMessageAt: unknown;
  unreadByHirer: number;
  unreadByWorker: number;
  createdAt: unknown;
}

export interface ChatMessageItem {
  messageId: string;
  conversationId: string;
  senderId: string;
  receiverId: string;
  participants: [string, string];
  senderName: string;
  senderImage: string;
  text: string;
  createdAt: unknown;
  readAt: unknown;
  isRead: boolean;
  hasPendingWrites?: boolean;
}

export interface ChatLaunchIntent {
  jobId: string;
  jobTitle: string;
  partnerUid?: string;
  partnerName?: string;
  partnerRole?: ChatUserRole;
  partnerImage?: string;
}

