import {
  ActiveHirerSummary,
  AppNotification,
  Application,
  Complaint,
  ComplaintCategory,
  ComplaintResponse,
  ComplaintStatus,
  ComplaintStatusHistory,
  ConfirmationCard,
  DistrictJobCount,
  DistrictName,
  EnrichedApplicant,
  EnrichedComplaint,
  EnrichedJob,
  HirerJobWithApplicants,
  HirerType,
  LangCode,
  NotificationType,
  PerkKey,
  ReviewTag,
  SkillKey,
  User,
  UserRole,
  WorkerApplicationDetail,
  WorkerProfile,
  WorkerReview,
} from '../types';
import {
  ALL_14_KERALA_DISTRICTS,
  haversineDistanceKm,
  validateCoordinates,
} from '../utils/keralaGeo';

export const SKILL_KEYS: SkillKey[] = [
  'mason',
  'painter',
  'plumber',
  'electrician',
  'coconut_climber',
  'farmhand',
  'helper',
];

export const KERALA_DISTRICTS: DistrictName[] = ALL_14_KERALA_DISTRICTS;

export const PERK_KEYS: PerkKey[] = ['food', 'stay', 'transport'];
export const HIRER_TYPES: HirerType[] = ['homeowner', 'farmer', 'shop', 'contractor'];
export const REVIEW_TAGS: ReviewTag[] = [
  'punctual',
  'skilled',
  'polite',
  'hardworking',
  'reliable',
];

export const COMPLAINT_CATEGORIES: ComplaintCategory[] = [
  'unpaid_wages',
  'partial_payment',
  'harassment',
  'unsafe_conditions',
  'fake_job',
  'wrong_wage',
  'work_mismatch',
  'other',
];

export const HIGH_SEVERITY_CATEGORIES: ComplaintCategory[] = [
  'unpaid_wages',
  'harassment',
  'unsafe_conditions',
];

export const COMPLAINT_STATUSES: ComplaintStatus[] = [
  'submitted',
  'delivered',
  'acknowledged',
  'under_review',
  'response_submitted',
  'resolved',
  'escalated',
];

const ALLOWED_EVIDENCE_PREFIXES = [
  'data:image/jpeg;base64,',
  'data:image/png;base64,',
  'data:image/webp;base64,',
  'data:application/pdf;base64,',
];

export function evaluateFairWage(skillKey: SkillKey, dailyWage: number): boolean {
  if (!Number.isFinite(dailyWage) || dailyWage <= 0) return false;
  if (skillKey === 'helper' || skillKey === 'farmhand') {
    return dailyWage >= 700;
  }
  return dailyWage >= 850;
}

export function isComplaintHighSeverity(category: ComplaintCategory): boolean {
  return HIGH_SEVERITY_CATEGORIES.includes(category);
}

export function isComplaintOver48hUnanswered(complaint: {
  status: ComplaintStatus;
  created_at: string;
}): boolean {
  if (complaint.status !== 'submitted' && complaint.status !== 'delivered') {
    return false;
  }
  const ageMs = Date.now() - new Date(complaint.created_at).getTime();
  return ageMs >= 48 * 3600 * 1000;
}

export function validateEvidenceDataUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.length > 2_800_000) {
    throw new Error('Evidence file exceeds 2MB size limit');
  }
  if (!ALLOWED_EVIDENCE_PREFIXES.some((p) => trimmed.startsWith(p))) {
    throw new Error('Only JPG, PNG, WebP images or PDF files are permitted');
  }
  return trimmed;
}

interface SimulatedDB {
  users: User[];
  jobs: Array<{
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
  }>;
  applications: Application[];
  workerProfiles: WorkerProfile[];
  confirmationCards: ConfirmationCard[];
  workerReviews: WorkerReview[];
  complaints: Complaint[];
  complaintResponses: Array<{
    id: number;
    complaint_id: number;
    sender_id: number;
    sender_role: UserRole;
    response_type: ComplaintResponse['response_type'];
    message: string;
    created_at: string;
  }>;
  complaintStatusHistory: Array<{
    id: number;
    complaint_id: number;
    old_status: ComplaintStatus | null;
    new_status: ComplaintStatus;
    changed_by: number;
    remarks: string;
    created_at: string;
  }>;
  notifications: AppNotification[];
}

export const STORAGE_KEY = 'thozhil_polyglot_db_v4';

function simHashPassword(raw: string): string {
  let h = 2166136261;
  for (let i = 0; i < raw.length; i += 1) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `simhash$${(h >>> 0).toString(16)}`;
}

function buildSeedDatabase(): SimulatedDB {
  const now = Date.now();
  const isoAgo = (hours: number) => new Date(now - hours * 3600 * 1000).toISOString();
  const tomorrow = new Date(now + 24 * 3600 * 1000).toISOString().slice(0, 10);
  const threeDaysAgo = new Date(now - 72 * 3600 * 1000).toISOString().slice(0, 10);
  const demoHash = simHashPassword('thozhil123');

  const users: User[] = [
    {
      id: 1,
      name: 'Rajan Nair',
      phone: '9847000001',
      password_hash: demoHash,
      role: 'hirer',
      hirer_type: 'homeowner',
      preferred_lang: 'ml',
      district: 'Palakkad',
      created_at: isoAgo(240),
    },
    {
      id: 2,
      name: 'Suresh Kumar',
      phone: '9847000002',
      password_hash: demoHash,
      role: 'worker',
      preferred_lang: 'ml',
      district: 'Palakkad',
      created_at: isoAgo(230),
    },
    {
      id: 3,
      name: 'Rafiq Islam',
      phone: '9847000003',
      password_hash: demoHash,
      role: 'worker',
      preferred_lang: 'bn',
      district: 'Ernakulam',
      created_at: isoAgo(220),
    },
    {
      id: 4,
      name: 'Meera Menon',
      phone: '9847000004',
      password_hash: demoHash,
      role: 'hirer',
      hirer_type: 'contractor',
      preferred_lang: 'en',
      district: 'Ernakulam',
      created_at: isoAgo(210),
    },
    {
      id: 5,
      name: 'Bikash Das',
      phone: '9847000005',
      password_hash: demoHash,
      role: 'worker',
      preferred_lang: 'or',
      district: 'Thrissur',
      created_at: isoAgo(200),
    },
    {
      id: 6,
      name: 'Dipak Borah',
      phone: '9847000006',
      password_hash: demoHash,
      role: 'worker',
      preferred_lang: 'as',
      district: 'Kozhikode',
      created_at: isoAgo(190),
    },
    {
      id: 7,
      name: 'Safety Admin',
      phone: '9847000099',
      password_hash: demoHash,
      role: 'admin',
      preferred_lang: 'en',
      district: 'Palakkad',
      created_at: isoAgo(300),
    },
  ];

  const jobs: SimulatedDB['jobs'] = [
    {
      id: 1,
      hirer_id: 1,
      skill_key: 'painter',
      district: 'Palakkad',
      site_area: 'Ottapalam Main Rd',
      full_address: 'Near Bus Stand, Ottapalam Main Road, Palakkad 679101',
      landmark: 'Opposite Ottapalam Post Office',
      latitude: 10.7726,
      longitude: 76.3774,
      work_date: tomorrow,
      daily_wage: 950,
      workers_needed: 2,
      perks: ['food'],
      fair_wage_badge: evaluateFairWage('painter', 950),
      status: 'open',
      created_at: isoAgo(6),
    },
    {
      id: 2,
      hirer_id: 4,
      skill_key: 'mason',
      district: 'Ernakulam',
      site_area: 'Kakkanad Infopark Rd',
      full_address: 'Athani Junction, Kakkanad Infopark Rd, Kochi 682030',
      landmark: 'Near Infopark Express Gate',
      latitude: 10.0102,
      longitude: 76.3619,
      work_date: tomorrow,
      daily_wage: 1050,
      workers_needed: 3,
      perks: ['food', 'stay'],
      fair_wage_badge: evaluateFairWage('mason', 1050),
      status: 'open',
      created_at: isoAgo(10),
    },
    {
      id: 3,
      hirer_id: 1,
      skill_key: 'coconut_climber',
      district: 'Palakkad',
      site_area: 'Chittur Farm',
      full_address: 'Chittur-Tattamangalam Road, Palakkad 678101',
      landmark: 'Beside Chittur Anicut Gate',
      latitude: 10.7007,
      longitude: 76.7438,
      work_date: tomorrow,
      daily_wage: 1100,
      workers_needed: 1,
      perks: ['food', 'transport'],
      fair_wage_badge: evaluateFairWage('coconut_climber', 1100),
      status: 'open',
      created_at: isoAgo(12),
    },
    {
      id: 4,
      hirer_id: 4,
      skill_key: 'plumber',
      district: 'Thrissur',
      site_area: 'Swaraj Round East',
      full_address: 'Swaraj Round East, Near Paramekkavu, Thrissur 680001',
      landmark: 'Near Paramekkavu Temple Gate',
      latitude: 10.5271,
      longitude: 76.2156,
      work_date: tomorrow,
      daily_wage: 900,
      workers_needed: 1,
      perks: ['transport'],
      fair_wage_badge: evaluateFairWage('plumber', 900),
      status: 'open',
      created_at: isoAgo(16),
    },
    {
      id: 5,
      hirer_id: 1,
      skill_key: 'farmhand',
      district: 'Malappuram',
      site_area: 'Manjeri Paddy Belt',
      full_address: 'Pandikkad Road, Manjeri, Malappuram 676121',
      landmark: 'Near Manjeri Medical College Gate',
      latitude: 11.1202,
      longitude: 76.1197,
      work_date: tomorrow,
      daily_wage: 750,
      workers_needed: 4,
      perks: ['food'],
      fair_wage_badge: evaluateFairWage('farmhand', 750),
      status: 'open',
      created_at: isoAgo(20),
    },
    {
      id: 6,
      hirer_id: 4,
      skill_key: 'electrician',
      district: 'Kozhikode',
      site_area: 'Mavoor Rd',
      full_address: 'Mavoor Road Junction, Kozhikode 673004',
      landmark: 'Opposite KSRTC Bus Terminal',
      latitude: 11.2572,
      longitude: 75.7847,
      work_date: tomorrow,
      daily_wage: 980,
      workers_needed: 1,
      perks: ['transport'],
      fair_wage_badge: evaluateFairWage('electrician', 980),
      status: 'open',
      created_at: isoAgo(24),
    },
    {
      id: 7,
      hirer_id: 1,
      skill_key: 'helper',
      district: 'Thiruvananthapuram',
      site_area: 'Kazhakkoottam',
      full_address: 'NH-66 Bypass, Kazhakkoottam, Thiruvananthapuram 695582',
      landmark: 'Near Technopark Phase 1 Gate',
      latitude: 8.5581,
      longitude: 76.8816,
      work_date: tomorrow,
      daily_wage: 720,
      workers_needed: 2,
      perks: ['stay'],
      fair_wage_badge: evaluateFairWage('helper', 720),
      status: 'open',
      created_at: isoAgo(26),
    },
    {
      id: 8,
      hirer_id: 1,
      skill_key: 'mason',
      district: 'Palakkad',
      site_area: 'Kalpathy Junction',
      full_address: 'Kalpathy Heritage Road, Palakkad 678003',
      landmark: 'Near Kalpathy River Bridge',
      latitude: 10.7932,
      longitude: 76.6531,
      work_date: tomorrow,
      daily_wage: 1000,
      workers_needed: 1,
      perks: ['food', 'stay'],
      fair_wage_badge: evaluateFairWage('mason', 1000),
      status: 'accepted',
      created_at: isoAgo(36),
    },
    {
      id: 9,
      hirer_id: 4,
      skill_key: 'mason',
      district: 'Ernakulam',
      site_area: 'Vyttila Hub Site',
      full_address: 'Vyttila Mobility Hub Rd, Kochi 682019',
      landmark: 'Near Vyttila Metro Station',
      latitude: 9.9675,
      longitude: 76.3186,
      work_date: threeDaysAgo,
      daily_wage: 1050,
      workers_needed: 1,
      perks: ['food'],
      fair_wage_badge: true,
      status: 'completed',
      created_at: isoAgo(80),
    },
    {
      id: 10,
      hirer_id: 4,
      skill_key: 'helper',
      district: 'Thrissur',
      site_area: 'Poothole Junction',
      full_address: 'Poothole Road, Thrissur 680004',
      landmark: 'Near Thrissur West Railway Gate',
      latitude: 10.5197,
      longitude: 76.2007,
      work_date: threeDaysAgo,
      daily_wage: 750,
      workers_needed: 1,
      perks: ['food'],
      fair_wage_badge: true,
      status: 'completed',
      created_at: isoAgo(90),
    },
    {
      id: 11,
      hirer_id: 4,
      skill_key: 'mason',
      district: 'Kollam',
      site_area: 'Chinnakada',
      full_address: 'Main Road, Chinnakada, Kollam 691001',
      landmark: 'Near Chinnakada Clock Tower',
      latitude: 8.8878,
      longitude: 76.5916,
      work_date: tomorrow,
      daily_wage: 980,
      workers_needed: 2,
      perks: ['food'],
      fair_wage_badge: evaluateFairWage('mason', 980),
      status: 'open',
      created_at: isoAgo(28),
    },
    {
      id: 12,
      hirer_id: 1,
      skill_key: 'coconut_climber',
      district: 'Pathanamthitta',
      site_area: 'Thiruvalla East',
      full_address: 'TK Road, Thiruvalla, Pathanamthitta 689101',
      landmark: 'Near Thiruvalla Private Bus Stand',
      latitude: 9.3834,
      longitude: 76.5741,
      work_date: tomorrow,
      daily_wage: 1150,
      workers_needed: 1,
      perks: ['food', 'transport'],
      fair_wage_badge: evaluateFairWage('coconut_climber', 1150),
      status: 'open',
      created_at: isoAgo(30),
    },
    {
      id: 13,
      hirer_id: 4,
      skill_key: 'painter',
      district: 'Alappuzha',
      site_area: 'Boat Jetty Road',
      full_address: 'Cullen Road, Near Boat Jetty, Alappuzha 688011',
      landmark: 'Opposite Alappuzha Boat Jetty',
      latitude: 9.4946,
      longitude: 76.3312,
      work_date: tomorrow,
      daily_wage: 920,
      workers_needed: 2,
      perks: ['food'],
      fair_wage_badge: evaluateFairWage('painter', 920),
      status: 'open',
      created_at: isoAgo(32),
    },
    {
      id: 14,
      hirer_id: 1,
      skill_key: 'plumber',
      district: 'Kottayam',
      site_area: 'Baker Junction',
      full_address: 'MC Road, Baker Junction, Kottayam 686001',
      landmark: 'Near CMS College Gate',
      latitude: 9.5923,
      longitude: 76.5221,
      work_date: tomorrow,
      daily_wage: 950,
      workers_needed: 1,
      perks: ['transport'],
      fair_wage_badge: evaluateFairWage('plumber', 950),
      status: 'open',
      created_at: isoAgo(34),
    },
    {
      id: 15,
      hirer_id: 1,
      skill_key: 'farmhand',
      district: 'Idukki',
      site_area: 'Thodupuzha Spice Estate',
      full_address: 'Muvattupuzha Road, Thodupuzha, Idukki 685584',
      landmark: 'Near Thodupuzha Municipal Market',
      latitude: 9.8959,
      longitude: 76.7184,
      work_date: tomorrow,
      daily_wage: 800,
      workers_needed: 3,
      perks: ['food', 'stay'],
      fair_wage_badge: evaluateFairWage('farmhand', 800),
      status: 'open',
      created_at: isoAgo(35),
    },
    {
      id: 16,
      hirer_id: 1,
      skill_key: 'farmhand',
      district: 'Wayanad',
      site_area: 'Kalpetta Coffee Estate',
      full_address: 'NH-766, Kalpetta Town, Wayanad 673121',
      landmark: 'Near Kalpetta New Bus Stand',
      latitude: 11.6103,
      longitude: 76.0825,
      work_date: tomorrow,
      daily_wage: 820,
      workers_needed: 4,
      perks: ['food', 'stay'],
      fair_wage_badge: evaluateFairWage('farmhand', 820),
      status: 'open',
      created_at: isoAgo(38),
    },
    {
      id: 17,
      hirer_id: 4,
      skill_key: 'electrician',
      district: 'Kannur',
      site_area: 'Fort Road',
      full_address: 'Fort Road, Near Town Square, Kannur 670001',
      landmark: 'Near Kannur Railway Station',
      latitude: 11.8695,
      longitude: 75.3679,
      work_date: tomorrow,
      daily_wage: 1000,
      workers_needed: 1,
      perks: ['transport'],
      fair_wage_badge: evaluateFairWage('electrician', 1000),
      status: 'open',
      created_at: isoAgo(40),
    },
    {
      id: 18,
      hirer_id: 4,
      skill_key: 'helper',
      district: 'Kasaragod',
      site_area: 'Kasaragod Bus Stand',
      full_address: 'MG Road, Kasaragod 671121',
      landmark: 'Near Kasaragod New Bus Stand',
      latitude: 12.5015,
      longitude: 74.9885,
      work_date: tomorrow,
      daily_wage: 740,
      workers_needed: 2,
      perks: ['food'],
      fair_wage_badge: evaluateFairWage('helper', 740),
      status: 'open',
      created_at: isoAgo(42),
    },
    {
      id: 19,
      hirer_id: 1,
      skill_key: 'helper',
      district: 'Palakkad',
      site_area: 'Shoranur Gate (Legacy Listing)',
      full_address: '',
      landmark: '',
      latitude: null,
      longitude: null,
      work_date: tomorrow,
      daily_wage: 720,
      workers_needed: 1,
      perks: ['food'],
      fair_wage_badge: evaluateFairWage('helper', 720),
      status: 'open',
      created_at: isoAgo(45),
    },
  ];

  const applications: Application[] = [
    { id: 1, job_id: 1, worker_id: 5, status: 'applied', created_at: isoAgo(5) },
    { id: 2, job_id: 1, worker_id: 6, status: 'applied', created_at: isoAgo(4) },
    { id: 3, job_id: 1, worker_id: 2, status: 'applied', created_at: isoAgo(3) },
    { id: 4, job_id: 8, worker_id: 3, status: 'accepted', created_at: isoAgo(32) },
    { id: 5, job_id: 9, worker_id: 3, status: 'completed', created_at: isoAgo(76) },
    { id: 6, job_id: 10, worker_id: 5, status: 'completed', created_at: isoAgo(88) },
  ];

  const confirmationCards: ConfirmationCard[] = [
    {
      id: 'CONF-804',
      jobId: 8,
      applicationId: 4,
      hirerId: 1,
      workerId: 3,
      hirerLang: 'ml',
      workerLang: 'bn',
      skillKey: 'mason',
      district: 'Palakkad',
      siteArea: 'Kalpathy Junction',
      agreedWage: 1000,
      paymentMode: 'direct_cash_or_upi',
      workDate: tomorrow,
      perks: ['food', 'stay'],
      createdAt: isoAgo(31),
    },
    {
      id: 'CONF-905',
      jobId: 9,
      applicationId: 5,
      hirerId: 4,
      workerId: 3,
      hirerLang: 'en',
      workerLang: 'bn',
      skillKey: 'mason',
      district: 'Ernakulam',
      siteArea: 'Vyttila Hub Site',
      agreedWage: 1050,
      paymentMode: 'direct_cash_or_upi',
      workDate: threeDaysAgo,
      perks: ['food'],
      createdAt: isoAgo(74),
    },
  ];

  const complaints: Complaint[] = [
    {
      id: 1,
      complaint_code: 'CMP-1001',
      worker_id: 3,
      hirer_id: 4,
      job_id: 9,
      application_id: 5,
      category: 'unsafe_conditions',
      description: 'Second-floor scaffolding plank had no side guardrail or safety rope during plastering.',
      expected_resolution: 'Install proper guardrail and safety harness before work continues.',
      evidence_url: '',
      evidence_name: '',
      evidence_type: '',
      anonymous_display: false,
      status: 'delivered',
      resolution_notes: '',
      admin_notes: '',
      created_at: isoAgo(52),
      updated_at: isoAgo(52),
    },
    {
      id: 2,
      complaint_code: 'CMP-1002',
      worker_id: 5,
      hirer_id: 4,
      job_id: 10,
      application_id: 6,
      category: 'partial_payment',
      description: 'Received ₹600 instead of agreed ₹750 after full day shift.',
      expected_resolution: 'Pay remaining ₹150 via direct UPI or cash.',
      evidence_url: '',
      evidence_name: '',
      evidence_type: '',
      anonymous_display: true,
      status: 'response_submitted',
      resolution_notes: '',
      admin_notes: '',
      created_at: isoAgo(18),
      updated_at: isoAgo(12),
    },
  ];

  const complaintResponses: SimulatedDB['complaintResponses'] = [
    {
      id: 1,
      complaint_id: 2,
      sender_id: 4,
      sender_role: 'hirer',
      response_type: 'message',
      message: 'Verified attendance register. Sending the pending ₹150 via cash today evening.',
      created_at: isoAgo(12),
    },
  ];

  const complaintStatusHistory: SimulatedDB['complaintStatusHistory'] = [
    {
      id: 1,
      complaint_id: 1,
      old_status: null,
      new_status: 'submitted',
      changed_by: 3,
      remarks: 'Complaint submitted by worker',
      created_at: isoAgo(52),
    },
    {
      id: 2,
      complaint_id: 1,
      old_status: 'submitted',
      new_status: 'delivered',
      changed_by: 3,
      remarks: 'Delivered directly to job provider account',
      created_at: isoAgo(52),
    },
    {
      id: 3,
      complaint_id: 2,
      old_status: null,
      new_status: 'submitted',
      changed_by: 5,
      remarks: 'Complaint submitted by worker',
      created_at: isoAgo(18),
    },
    {
      id: 4,
      complaint_id: 2,
      old_status: 'submitted',
      new_status: 'delivered',
      changed_by: 5,
      remarks: 'Delivered directly to job provider account',
      created_at: isoAgo(18),
    },
    {
      id: 5,
      complaint_id: 2,
      old_status: 'delivered',
      new_status: 'acknowledged',
      changed_by: 4,
      remarks: 'Job provider acknowledged the complaint',
      created_at: isoAgo(15),
    },
    {
      id: 6,
      complaint_id: 2,
      old_status: 'acknowledged',
      new_status: 'response_submitted',
      changed_by: 4,
      remarks: 'Job provider submitted a response',
      created_at: isoAgo(12),
    },
  ];

  const notifications: AppNotification[] = [
    {
      id: 1,
      recipient_id: 1,
      complaint_id: null,
      title: 'Suresh Kumar applied for Painter job',
      message: 'Ottapalam Main Rd · Palakkad · ₹950/day',
      notification_type: 'info',
      is_read: false,
      created_at: isoAgo(3),
    },
    {
      id: 2,
      recipient_id: 2,
      complaint_id: null,
      title: 'Safety & Fair Wage Protection Active',
      message: 'Use Report a Problem on any job card or confirmation card for direct support.',
      notification_type: 'info',
      is_read: false,
      created_at: isoAgo(2),
    },
    {
      id: 3,
      recipient_id: 3,
      complaint_id: 1,
      title: 'Complaint delivered (CMP-1001)',
      message: 'Your unsafe working conditions complaint was delivered to Meera Menon.',
      notification_type: 'complaint_delivered',
      is_read: false,
      created_at: isoAgo(52),
    },
    {
      id: 4,
      recipient_id: 4,
      complaint_id: 1,
      title: 'New worker complaint (CMP-1001)',
      message: 'Unsafe working conditions reported for Mason job in Ernakulam.',
      notification_type: 'new_complaint',
      is_read: false,
      created_at: isoAgo(52),
    },
    {
      id: 5,
      recipient_id: 7,
      complaint_id: 1,
      title: '48h+ Unanswered Safety Alert (CMP-1001)',
      message: 'Unsafe working conditions complaint in Ernakulam is awaiting hirer response.',
      notification_type: 'complaint_escalated',
      is_read: false,
      created_at: isoAgo(4),
    },
  ];

  const sureshReviews: WorkerReview[] = [
    {
      id: 'rev-s1',
      jobId: 101,
      applicationId: 801,
      hirerId: 1,
      hirerName: 'Rajan Nair',
      workerId: 2,
      rating: 5,
      tags: ['punctual', 'skilled', 'polite'],
      comment: 'Neat exterior wall painting and clean edge work.',
      paymentSettledConfirmed: true,
      createdAt: isoAgo(72),
    },
    {
      id: 'rev-s2',
      jobId: 102,
      applicationId: 802,
      hirerId: 4,
      hirerName: 'Meera Menon',
      workerId: 2,
      rating: 5,
      tags: ['skilled', 'reliable'],
      comment: 'Fixed bathroom tap leak quickly without extra pipe waste.',
      paymentSettledConfirmed: true,
      createdAt: isoAgo(120),
    },
    {
      id: 'rev-s3',
      jobId: 103,
      applicationId: 803,
      hirerId: 1,
      hirerName: 'Aravind P.',
      workerId: 2,
      rating: 4,
      tags: ['punctual', 'polite'],
      comment: 'Arrived at 8:00 AM sharp and finished primer coat on time.',
      paymentSettledConfirmed: true,
      createdAt: isoAgo(180),
    },
    ...Array.from({ length: 7 }, (_, idx) => ({
      id: `rev-s-hist-${idx}`,
      jobId: 110 + idx,
      applicationId: 810 + idx,
      hirerId: idx % 2 === 0 ? 1 : 4,
      hirerName: idx % 2 === 0 ? 'Karthik V.' : 'Lakshmi Devi',
      workerId: 2,
      rating: idx < 5 ? 5 : 4,
      tags: (idx % 2 === 0 ? ['punctual', 'skilled'] : ['polite', 'hardworking']) as ReviewTag[],
      comment:
        idx < 5
          ? 'Dependable local tradesperson, fair direct payment at shift end.'
          : 'Good work quality and steady pace.',
      paymentSettledConfirmed: true,
      createdAt: isoAgo(240 + idx * 48),
    })),
  ];

  const rafiqReviews: WorkerReview[] = [
    {
      id: 'rev-r1',
      jobId: 201,
      applicationId: 901,
      hirerId: 4,
      hirerName: 'Meera Menon',
      workerId: 3,
      rating: 5,
      tags: ['hardworking', 'skilled', 'reliable'],
      comment: 'Completed compound wall plastering ahead of schedule.',
      paymentSettledConfirmed: true,
      createdAt: isoAgo(64),
    },
    {
      id: 'rev-r2',
      jobId: 202,
      applicationId: 902,
      hirerId: 1,
      hirerName: 'Rajan Nair',
      workerId: 3,
      rating: 5,
      tags: ['punctual', 'hardworking', 'polite'],
      comment: 'Very careful with cement mixing ratios and tile leveling.',
      paymentSettledConfirmed: true,
      createdAt: isoAgo(140),
    },
    ...Array.from({ length: 8 }, (_, idx) => ({
      id: `rev-r-hist-${idx}`,
      jobId: 210 + idx,
      applicationId: 910 + idx,
      hirerId: idx % 2 === 0 ? 4 : 1,
      hirerName: idx % 2 === 0 ? 'Thomas George' : 'Sunil K.',
      workerId: 3,
      rating: idx === 7 ? 4 : 5,
      tags: (idx % 2 === 0 ? ['hardworking', 'reliable'] : ['skilled', 'punctual']) as ReviewTag[],
      comment: 'Strong masonry experience and clear communication.',
      paymentSettledConfirmed: true,
      createdAt: isoAgo(220 + idx * 40),
    })),
  ];

  const bikashReviews: WorkerReview[] = [
    {
      id: 'rev-b1',
      jobId: 301,
      applicationId: 951,
      hirerId: 4,
      hirerName: 'Meera Menon',
      workerId: 5,
      rating: 5,
      tags: ['punctual', 'hardworking'],
      comment: 'Fast wall sanding and priming support.',
      paymentSettledConfirmed: true,
      createdAt: isoAgo(96),
    },
    {
      id: 'rev-b2',
      jobId: 302,
      applicationId: 952,
      hirerId: 1,
      hirerName: 'Rajan Nair',
      workerId: 5,
      rating: 4,
      tags: ['polite', 'hardworking'],
      comment: 'Helpful and cooperative throughout the day.',
      paymentSettledConfirmed: true,
      createdAt: isoAgo(190),
    },
  ];

  const dipakReviews: WorkerReview[] = [
    {
      id: 'rev-d1',
      jobId: 401,
      applicationId: 961,
      hirerId: 4,
      hirerName: 'Meera Menon',
      workerId: 6,
      rating: 5,
      tags: ['skilled', 'polite'],
      comment: 'Clean wiring check and switchboard replacement.',
      paymentSettledConfirmed: true,
      createdAt: isoAgo(110),
    },
  ];

  const workerReviews = [...sureshReviews, ...rafiqReviews, ...bikashReviews, ...dipakReviews];

  const workerProfiles: WorkerProfile[] = [
    recalcProfile(
      {
        userId: 2,
        skills: ['painter', 'plumber'],
        homeState: 'Kerala',
        availableToday: true,
        averageRating: 4.7,
        totalRatings: 10,
        ratingBreakdown: { 5: 7, 4: 3, 3: 0, 2: 0, 1: 0 },
        topTags: ['punctual', 'skilled', 'polite'],
      },
      sureshReviews
    ),
    recalcProfile(
      {
        userId: 3,
        skills: ['mason', 'helper'],
        homeState: 'West Bengal',
        availableToday: true,
        averageRating: 4.9,
        totalRatings: 10,
        ratingBreakdown: { 5: 9, 4: 1, 3: 0, 2: 0, 1: 0 },
        topTags: ['hardworking', 'reliable', 'skilled'],
      },
      rafiqReviews
    ),
    recalcProfile(
      {
        userId: 5,
        skills: ['painter', 'helper'],
        homeState: 'Odisha',
        availableToday: true,
        averageRating: 4.5,
        totalRatings: 2,
        ratingBreakdown: { 5: 1, 4: 1, 3: 0, 2: 0, 1: 0 },
        topTags: ['hardworking', 'punctual'],
      },
      bikashReviews
    ),
    recalcProfile(
      {
        userId: 6,
        skills: ['electrician', 'helper'],
        homeState: 'Assam',
        availableToday: true,
        averageRating: 5.0,
        totalRatings: 1,
        ratingBreakdown: { 5: 1, 4: 0, 3: 0, 2: 0, 1: 0 },
        topTags: ['skilled', 'polite'],
      },
      dipakReviews
    ),
  ];

  return {
    users,
    jobs,
    applications,
    workerProfiles,
    confirmationCards,
    workerReviews,
    complaints,
    complaintResponses,
    complaintStatusHistory,
    notifications,
  };
}

function recalcProfile(profile: WorkerProfile, reviews: WorkerReview[]): WorkerProfile {
  const breakdown: Record<1 | 2 | 3 | 4 | 5, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  const tagCounts: Record<string, number> = {};
  let sum = 0;

  for (const r of reviews) {
    const score = Math.min(5, Math.max(1, Math.round(r.rating))) as 1 | 2 | 3 | 4 | 5;
    sum += score;
    breakdown[score] += 1;
    for (const tag of r.tags) {
      tagCounts[tag] = (tagCounts[tag] || 0) + 1;
    }
  }

  const totalRatings = reviews.length;
  const averageRating = totalRatings > 0 ? Number((sum / totalRatings).toFixed(1)) : 0;
  const topTags = Object.entries(tagCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([tag]) => tag as ReviewTag);

  return {
    ...profile,
    averageRating,
    totalRatings,
    ratingBreakdown: breakdown,
    topTags,
  };
}

function loadDB(): SimulatedDB {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SimulatedDB;
      return {
        ...parsed,
        complaints: parsed.complaints || [],
        complaintResponses: parsed.complaintResponses || [],
        complaintStatusHistory: parsed.complaintStatusHistory || [],
        notifications: parsed.notifications || [],
      };
    }
  } catch {
    // ignore storage errors
  }
  const seeded = buildSeedDatabase();
  saveDB(seeded);
  return seeded;
}

function saveDB(db: SimulatedDB): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // ignore quota errors
  }
}

function pushNotification(
  db: SimulatedDB,
  payload: {
    recipientId: number;
    complaintId: number | null;
    title: string;
    message: string;
    type: NotificationType;
  }
) {
  const nextId = db.notifications.reduce((m, n) => Math.max(m, n.id), 0) + 1;
  db.notifications.unshift({
    id: nextId,
    recipient_id: payload.recipientId,
    complaint_id: payload.complaintId,
    title: payload.title,
    message: payload.message,
    notification_type: payload.type,
    is_read: false,
    created_at: new Date().toISOString(),
  });
}

function hydrateComplaint(
  db: SimulatedDB,
  c: Complaint,
  viewerRole: UserRole,
  viewerId: number
): EnrichedComplaint {
  const job = db.jobs.find((j) => j.id === c.job_id);
  const hirer = db.users.find((u) => u.id === c.hirer_id);
  const worker = db.users.find((u) => u.id === c.worker_id);

  const isOwnerWorker = viewerRole === 'worker' && c.worker_id === viewerId;
  const isAdmin = viewerRole === 'admin';
  const hideWorker = c.anonymous_display && !isOwnerWorker && !isAdmin;

  const responses: ComplaintResponse[] = db.complaintResponses
    .filter((r) => r.complaint_id === c.id)
    .filter((r) => r.response_type !== 'admin_note' || isAdmin)
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    .map((r) => {
      const sender = db.users.find((u) => u.id === r.sender_id);
      const maskSender = hideWorker && r.sender_role === 'worker';
      return {
        id: r.id,
        complaint_id: r.complaint_id,
        sender_id: maskSender ? null : r.sender_id,
        sender_role: r.sender_role,
        sender_name: maskSender
          ? 'Anonymous Worker'
          : r.sender_role === 'admin'
            ? 'Platform Safety Admin'
            : sender?.name || 'User',
        response_type: r.response_type,
        message: r.message,
        created_at: r.created_at,
      };
    });

  const history: ComplaintStatusHistory[] = db.complaintStatusHistory
    .filter((h) => h.complaint_id === c.id)
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    .map((h) => {
      const actor = db.users.find((u) => u.id === h.changed_by);
      const actorRole = actor?.role || 'worker';
      const maskActor = hideWorker && actorRole === 'worker';
      return {
        id: h.id,
        complaint_id: h.complaint_id,
        old_status: h.old_status,
        new_status: h.new_status,
        changed_by: h.changed_by,
        changed_by_role: actorRole,
        changed_by_name: maskActor
          ? 'Anonymous Worker'
          : actorRole === 'admin'
            ? 'Platform Safety Admin'
            : actor?.name || 'User',
        remarks: h.remarks,
        created_at: h.created_at,
      };
    });

  return {
    ...c,
    worker_id: isAdmin || isOwnerWorker ? c.worker_id : null,
    admin_notes: isAdmin ? c.admin_notes || '' : '',
    skill_key: job?.skill_key || 'helper',
    district: job?.district || 'Palakkad',
    site_area: job?.site_area || '',
    daily_wage: job?.daily_wage || 0,
    work_date: job?.work_date,
    hirer_name: hirer?.name || 'Job Provider',
    hirer_type: hirer?.hirer_type,
    worker_name: hideWorker ? 'Anonymous Worker' : worker?.name || 'Worker',
    worker_phone: isAdmin ? worker?.phone : undefined,
    hirer_phone: isAdmin ? hirer?.phone : undefined,
    responses,
    history,
  };
}

export class RoleMismatchError extends Error {
  actualRole: UserRole;
  constructor(actualRole: UserRole) {
    super(
      actualRole === 'hirer'
        ? 'ROLE_MISMATCH_HIRER'
        : actualRole === 'admin'
          ? 'ROLE_MISMATCH_ADMIN'
          : 'ROLE_MISMATCH_WORKER'
    );
    this.actualRole = actualRole;
  }
}

export const dataService = {
  resetDemoData(): void {
    const seeded = buildSeedDatabase();
    saveDB(seeded);
  },

  getDemoPersonas(): Array<{ id: number; name: string; role: UserRole; lang: LangCode; tagKey: string }> {
    return [
      { id: 1, name: 'Rajan', role: 'hirer', lang: 'ml', tagKey: 'demoHirerDesc' },
      { id: 2, name: 'Suresh', role: 'worker', lang: 'ml', tagKey: 'demoLocalDesc' },
      { id: 3, name: 'Rafiq', role: 'worker', lang: 'bn', tagKey: 'demoMigrantDesc' },
      { id: 7, name: 'Admin', role: 'admin', lang: 'en', tagKey: 'demoAdminDesc' },
    ];
  },

  getUserById(userId: number): Omit<User, 'password_hash'> | null {
    const db = loadDB();
    const u = db.users.find((x) => x.id === userId);
    if (!u) return null;
    const { password_hash: _p, ...safe } = u;
    return safe;
  },

  getHirersList(): Array<{ id: number; name: string; district: DistrictName }> {
    const db = loadDB();
    return db.users
      .filter((u) => u.role === 'hirer')
      .map((u) => ({ id: u.id, name: u.name, district: u.district }));
  },

  login(
    phone: string,
    password: string,
    expectedRole?: UserRole
  ): { user: Omit<User, 'password_hash'>; profile: WorkerProfile | null } {
    const db = loadDB();
    const u = db.users.find((x) => x.phone === phone.trim());
    if (!u || u.password_hash !== simHashPassword(password)) {
      throw new Error('Invalid phone number or password');
    }
    if (expectedRole && u.role !== expectedRole) {
      throw new RoleMismatchError(u.role);
    }
    const { password_hash: _p, ...safe } = u;
    const profile =
      u.role === 'worker' ? db.workerProfiles.find((p) => p.userId === u.id) || null : null;
    return { user: safe, profile };
  },

  register(payload: {
    name: string;
    phone: string;
    password: string;
    role: 'worker' | 'hirer';
    hirer_type?: HirerType;
    preferred_lang: LangCode;
    district: DistrictName;
    skills?: SkillKey[];
    homeState?: string;
  }): { user: Omit<User, 'password_hash'>; profile: WorkerProfile | null } {
    const db = loadDB();
    const phone = payload.phone.trim();
    if (!/^[0-9]{10,15}$/.test(phone)) {
      throw new Error('Please enter a valid 10-digit phone number');
    }
    if (db.users.some((u) => u.phone === phone)) {
      throw new Error('Phone number already registered');
    }
    if (payload.password.length < 6) {
      throw new Error('Password must be at least 6 characters');
    }

    const nextId = db.users.reduce((m, u) => Math.max(m, u.id), 0) + 1;
    const newUser: User = {
      id: nextId,
      name: payload.name.trim(),
      phone,
      password_hash: simHashPassword(payload.password),
      role: payload.role,
      hirer_type: payload.role === 'hirer' ? payload.hirer_type || 'homeowner' : undefined,
      preferred_lang: payload.preferred_lang,
      district: payload.district,
      created_at: new Date().toISOString(),
    };
    db.users.push(newUser);

    let profile: WorkerProfile | null = null;
    if (payload.role === 'worker') {
      profile = {
        userId: nextId,
        skills: payload.skills && payload.skills.length > 0 ? payload.skills : ['helper'],
        homeState: payload.homeState?.trim() || 'Kerala',
        availableToday: true,
        averageRating: 0,
        totalRatings: 0,
        ratingBreakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
        topTags: [],
      };
      db.workerProfiles.push(profile);
    }

    saveDB(db);
    const { password_hash: _p, ...safe } = newUser;
    return { user: safe, profile };
  },

  updateUserLanguage(userId: number, lang: LangCode): Omit<User, 'password_hash'> | null {
    const db = loadDB();
    const idx = db.users.findIndex((u) => u.id === userId);
    if (idx === -1) return null;
    db.users[idx].preferred_lang = lang;
    saveDB(db);
    const { password_hash: _p, ...safe } = db.users[idx];
    return safe;
  },

  toggleAvailability(workerId: number, availableToday: boolean): WorkerProfile | null {
    const db = loadDB();
    const idx = db.workerProfiles.findIndex((p) => p.userId === workerId);
    if (idx === -1) return null;
    db.workerProfiles[idx].availableToday = availableToday;
    saveDB(db);
    return db.workerProfiles[idx];
  },

  updateWorkerProfile(
    workerId: number,
    payload: { skills: SkillKey[]; district: DistrictName }
  ): { user: Omit<User, 'password_hash'> | null; profile: WorkerProfile | null } {
    const db = loadDB();
    const uIdx = db.users.findIndex((u) => u.id === workerId);
    if (uIdx !== -1) {
      db.users[uIdx].district = payload.district;
    }
    const pIdx = db.workerProfiles.findIndex((p) => p.userId === workerId);
    if (pIdx !== -1 && payload.skills.length > 0) {
      db.workerProfiles[pIdx].skills = [...new Set(payload.skills)];
    }
    saveDB(db);
    const safeUser = uIdx !== -1 ? this.getUserById(workerId) : null;
    return { user: safeUser, profile: pIdx !== -1 ? db.workerProfiles[pIdx] : null };
  },

  listActiveHirersWithCounts(): ActiveHirerSummary[] {
    const db = loadDB();
    const map = new Map<number, ActiveHirerSummary>();
    const openJobs = [...db.jobs]
      .filter((j) => j.status === 'open')
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    for (const job of openJobs) {
      const hirer = db.users.find((u) => u.id === job.hirer_id);
      if (!hirer) continue;
      const existing = map.get(hirer.id);
      if (existing) {
        existing.openJobCount += 1;
        if (!existing.skillKeys.includes(job.skill_key)) {
          existing.skillKeys.push(job.skill_key);
        }
      } else {
        map.set(hirer.id, {
          hirer_id: hirer.id,
          hirer_name: hirer.name,
          hirer_type: hirer.hirer_type,
          district: hirer.district,
          openJobCount: 1,
          skillKeys: [job.skill_key],
        });
      }
    }
    return Array.from(map.values());
  },

  getDistrictJobCounts(): DistrictJobCount[] {
    const db = loadDB();
    const counts = new Map<DistrictName, number>();
    for (const d of KERALA_DISTRICTS) {
      counts.set(d, 0);
    }
    for (const j of db.jobs) {
      if (j.status !== 'open') continue;
      counts.set(j.district, (counts.get(j.district) || 0) + 1);
    }
    return KERALA_DISTRICTS.map((district) => ({
      district,
      openCount: counts.get(district) || 0,
    }));
  },

  listOpenJobs(filters: {
    skill?: SkillKey | 'all';
    district?: DistrictName | 'all';
    hirerId?: number | 'all';
    fairOnly?: boolean;
    perk?: PerkKey | 'all';
    minWage?: number;
    availableOnly?: boolean;
    workerLat?: number | null;
    workerLng?: number | null;
    maxDistanceKm?: number | null;
    sortBy?: 'fair_first' | 'highest_wage' | 'newest' | 'distance';
    currentUserId?: number;
  }): EnrichedJob[] {
    const db = loadDB();
    const hasWorkerCoords =
      typeof filters.workerLat === 'number' &&
      typeof filters.workerLng === 'number' &&
      Number.isFinite(filters.workerLat) &&
      Number.isFinite(filters.workerLng);

    return db.jobs
      .map((j) => {
        const hirer = db.users.find((u) => u.id === j.hirer_id);
        const jobApps = db.applications.filter((a) => a.job_id === j.id);
        const acceptedCount = jobApps.filter(
          (a) => a.status === 'accepted' || a.status === 'completed'
        ).length;
        const hasJobCoords =
          typeof j.latitude === 'number' &&
          typeof j.longitude === 'number' &&
          Number.isFinite(j.latitude) &&
          Number.isFinite(j.longitude);
        const distanceKm =
          hasWorkerCoords && hasJobCoords
            ? haversineDistanceKm(
                filters.workerLat!,
                filters.workerLng!,
                j.latitude!,
                j.longitude!
              )
            : null;
        return {
          ...j,
          hirer_name: hirer?.name || 'Local Hirer',
          hirer_type: hirer?.hirer_type,
          hirer_lang: hirer?.preferred_lang || 'ml',
          applicant_count: jobApps.length,
          accepted_count: acceptedCount,
          user_applied: filters.currentUserId
            ? jobApps.some((a) => a.worker_id === filters.currentUserId)
            : false,
          distance_km: distanceKm,
        };
      })
      .filter((j) => {
        if (j.status !== 'open') return false;
        if (filters.skill && filters.skill !== 'all' && j.skill_key !== filters.skill) return false;
        if (filters.district && filters.district !== 'all' && j.district !== filters.district)
          return false;
        if (filters.hirerId && filters.hirerId !== 'all' && j.hirer_id !== filters.hirerId)
          return false;
        if (filters.fairOnly && !j.fair_wage_badge) return false;
        if (filters.perk && filters.perk !== 'all' && !j.perks.includes(filters.perk)) return false;
        if (filters.minWage && filters.minWage > 0 && j.daily_wage < filters.minWage) return false;
        if (filters.availableOnly && j.workers_needed <= j.accepted_count) return false;
        if (
          hasWorkerCoords &&
          filters.maxDistanceKm != null &&
          filters.maxDistanceKm > 0
        ) {
          if (j.distance_km === null || j.distance_km === undefined) return false;
          if (j.distance_km > filters.maxDistanceKm) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (filters.sortBy === 'distance' && hasWorkerCoords) {
          const da = a.distance_km ?? Number.POSITIVE_INFINITY;
          const dbDist = b.distance_km ?? Number.POSITIVE_INFINITY;
          if (da !== dbDist) return da - dbDist;
        }
        if (filters.sortBy === 'highest_wage') {
          return b.daily_wage - a.daily_wage;
        }
        if (filters.sortBy === 'fair_first') {
          if (a.fair_wage_badge !== b.fair_wage_badge) return a.fair_wage_badge ? -1 : 1;
        }
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
  },

  createJob(
    hirerId: number,
    payload: {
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
    }
  ) {
    const coordCheck = validateCoordinates(payload.latitude, payload.longitude);
    if (!coordCheck.valid) {
      throw new Error(coordCheck.error || 'Invalid location coordinates');
    }

    const db = loadDB();
    const nextId = db.jobs.reduce((m, j) => Math.max(m, j.id), 0) + 1;
    const tomorrow = new Date(Date.now() + 24 * 3600 * 1000).toISOString().slice(0, 10);
    const hasCoords =
      typeof payload.latitude === 'number' &&
      typeof payload.longitude === 'number' &&
      Number.isFinite(payload.latitude) &&
      Number.isFinite(payload.longitude);

    const newJob = {
      id: nextId,
      hirer_id: hirerId,
      skill_key: payload.skill_key,
      district: payload.district,
      site_area: payload.site_area?.trim() || '',
      full_address: payload.full_address?.trim() || '',
      landmark: payload.landmark?.trim() || '',
      latitude: hasCoords ? Number(payload.latitude!.toFixed(6)) : null,
      longitude: hasCoords ? Number(payload.longitude!.toFixed(6)) : null,
      work_note: payload.work_note?.trim() || '',
      work_date: payload.work_date || tomorrow,
      daily_wage: Math.round(payload.daily_wage),
      workers_needed: Math.max(1, Math.min(50, Math.round(payload.workers_needed))),
      perks: payload.perks,
      fair_wage_badge: evaluateFairWage(payload.skill_key, payload.daily_wage),
      status: 'open' as const,
      created_at: new Date().toISOString(),
    };
    db.jobs.unshift(newJob);
    saveDB(db);
    return newJob;
  },

  applyToJob(jobId: number, workerId: number): Application {
    const db = loadDB();
    const job = db.jobs.find((j) => j.id === jobId);
    if (!job || job.status !== 'open') {
      throw new Error('Job is no longer open');
    }
    if (db.applications.some((a) => a.job_id === jobId && a.worker_id === workerId)) {
      throw new Error('Already applied to this job');
    }
    const nextId = db.applications.reduce((m, a) => Math.max(m, a.id), 0) + 1;
    const app: Application = {
      id: nextId,
      job_id: jobId,
      worker_id: workerId,
      status: 'applied',
      created_at: new Date().toISOString(),
    };
    db.applications.push(app);
    const worker = db.users.find((u) => u.id === workerId);
    pushNotification(db, {
      recipientId: job.hirer_id,
      complaintId: null,
      title: `${worker?.name || 'Worker'} applied for ${job.skill_key}`,
      message: `${job.district}${job.site_area ? ` · ${job.site_area}` : ''} · ₹${job.daily_wage}/day`,
      type: 'info',
    });
    saveDB(db);
    return app;
  },

  withdrawApplication(applicationId: number, workerId: number): void {
    const db = loadDB();
    const idx = db.applications.findIndex(
      (a) => a.id === applicationId && a.worker_id === workerId && a.status === 'applied'
    );
    if (idx === -1) throw new Error('Pending application not found');
    db.applications.splice(idx, 1);
    saveDB(db);
  },

  getHirerJobs(hirerId: number): HirerJobWithApplicants[] {
    const db = loadDB();
    return db.jobs
      .filter((j) => j.hirer_id === hirerId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .map((job) => {
        const jobApps = db.applications.filter((a) => a.job_id === job.id);
        const acceptedCount = jobApps.filter(
          (a) => a.status === 'accepted' || a.status === 'completed'
        ).length;
        const applicants: EnrichedApplicant[] = jobApps.map((a) => {
          const worker = db.users.find((u) => u.id === a.worker_id);
          const profile = db.workerProfiles.find((p) => p.userId === a.worker_id) || {
            userId: a.worker_id,
            skills: ['helper'],
            homeState: 'Kerala',
            availableToday: true,
            averageRating: 0,
            totalRatings: 0,
            ratingBreakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
            topTags: [],
          };
          const card = db.confirmationCards.find((c) => c.applicationId === a.id) || null;
          const reviewed = db.workerReviews.some((r) => r.applicationId === a.id);
          return {
            ...a,
            worker_name: worker?.name || 'Worker',
            worker_phone: worker?.phone || '',
            worker_lang: worker?.preferred_lang || 'ml',
            worker_district: worker?.district || job.district,
            workerProfile: profile,
            confirmationCard: card,
            reviewed,
          };
        });
        return {
          ...job,
          accepted_count: acceptedCount,
          applicants,
        };
      });
  },

  getWorkerApplications(workerId: number): WorkerApplicationDetail[] {
    const db = loadDB();
    return db.applications
      .filter((a) => a.worker_id === workerId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .map((a) => {
        const job = db.jobs.find((j) => j.id === a.job_id)!;
        const hirer = db.users.find((u) => u.id === job.hirer_id);
        const card = db.confirmationCards.find((c) => c.applicationId === a.id) || null;
        return {
          ...a,
          skill_key: job.skill_key,
          district: job.district,
          site_area: job.site_area,
          full_address: job.full_address,
          landmark: job.landmark,
          latitude: job.latitude ?? null,
          longitude: job.longitude ?? null,
          work_note: job.work_note,
          work_date: job.work_date,
          daily_wage: job.daily_wage,
          workers_needed: job.workers_needed,
          perks: job.perks,
          fair_wage_badge: job.fair_wage_badge,
          job_status: job.status,
          hirer_name: hirer?.name || 'Hirer',
          hirer_type: hirer?.hirer_type,
          hirer_phone: hirer?.phone || '',
          hirer_lang: hirer?.preferred_lang || 'ml',
          confirmationCard: card,
        };
      });
  },

  acceptApplication(applicationId: number, hirerId: number): ConfirmationCard {
    const db = loadDB();
    const appIdx = db.applications.findIndex((a) => a.id === applicationId);
    if (appIdx === -1) throw new Error('Application not found');

    const app = db.applications[appIdx];
    const jobIdx = db.jobs.findIndex((j) => j.id === app.job_id);
    if (jobIdx === -1) throw new Error('Job not found');
    const job = db.jobs[jobIdx];

    if (job.hirer_id !== hirerId) throw new Error('Only the job hirer can accept applicants');
    if (job.status !== 'open') throw new Error('Job is no longer open');

    const hirer = db.users.find((u) => u.id === job.hirer_id);
    const worker = db.users.find((u) => u.id === app.worker_id);

    db.applications[appIdx] = { ...app, status: 'accepted' };

    const acceptedCount = db.applications.filter(
      (item) =>
        item.job_id === job.id &&
        (item.status === 'accepted' || item.status === 'completed')
    ).length;

    if (acceptedCount >= job.workers_needed) {
      db.applications = db.applications.map((item) => {
        if (item.job_id === job.id && item.status === 'applied') {
          return { ...item, status: 'rejected' };
        }
        return item;
      });
      db.jobs[jobIdx].status = 'accepted';
    }

    const workDate =
      job.work_date || new Date(Date.now() + 24 * 3600 * 1000).toISOString().slice(0, 10);
    const card: ConfirmationCard = {
      id: `CONF-${100 + db.confirmationCards.length + job.id}`,
      jobId: job.id,
      applicationId: app.id,
      hirerId: job.hirer_id,
      workerId: app.worker_id,
      hirerLang: hirer?.preferred_lang || 'ml',
      workerLang: worker?.preferred_lang || 'hi',
      skillKey: job.skill_key,
      district: job.district,
      siteArea: job.site_area,
      agreedWage: job.daily_wage,
      paymentMode: 'direct_cash_or_upi',
      workDate,
      perks: job.perks,
      createdAt: new Date().toISOString(),
    };
    db.confirmationCards.push(card);
    pushNotification(db, {
      recipientId: app.worker_id,
      complaintId: null,
      title: `Accepted by ${hirer?.name || 'Job Provider'}`,
      message: `${job.skill_key} · ${job.district} · ₹${job.daily_wage}/day (${card.id})`,
      type: 'info',
    });
    saveDB(db);
    return card;
  },

  rejectApplication(applicationId: number, hirerId: number): void {
    const db = loadDB();
    const appIdx = db.applications.findIndex((a) => a.id === applicationId);
    if (appIdx === -1) throw new Error('Application not found');
    const job = db.jobs.find((j) => j.id === db.applications[appIdx].job_id);
    if (!job || job.hirer_id !== hirerId) throw new Error('Unauthorized');
    db.applications[appIdx].status = 'rejected';
    saveDB(db);
  },

  completeApplication(applicationId: number, hirerId: number, paymentSettledConfirmed: boolean): void {
    if (!paymentSettledConfirmed) {
      throw new Error('Direct payment settlement confirmation is required');
    }
    const db = loadDB();
    const appIdx = db.applications.findIndex((a) => a.id === applicationId);
    if (appIdx === -1) throw new Error('Application not found');

    const app = db.applications[appIdx];
    const jobIdx = db.jobs.findIndex((j) => j.id === app.job_id);
    if (jobIdx === -1) throw new Error('Job not found');
    if (db.jobs[jobIdx].hirer_id !== hirerId) throw new Error('Unauthorized');

    db.applications[appIdx].status = 'completed';
    const remainingAccepted = db.applications.some(
      (item) => item.job_id === app.job_id && item.status === 'accepted'
    );
    if (!remainingAccepted) {
      db.jobs[jobIdx].status = 'completed';
    }
    saveDB(db);
  },

  createReview(
    hirerId: number,
    payload: {
      applicationId: number;
      rating: number;
      tags: ReviewTag[];
      comment: string;
      paymentSettledConfirmed: boolean;
    }
  ): { review: WorkerReview; profile: WorkerProfile } {
    if (!payload.paymentSettledConfirmed) {
      throw new Error('Direct payment settlement confirmation is required');
    }
    const db = loadDB();
    const app = db.applications.find((a) => a.id === payload.applicationId);
    if (!app || app.status !== 'completed') {
      throw new Error('Job must be completed before submitting a rating');
    }
    const job = db.jobs.find((j) => j.id === app.job_id);
    if (!job || job.hirer_id !== hirerId) {
      throw new Error('Only the job hirer can submit a rating');
    }
    if (db.workerReviews.some((r) => r.applicationId === payload.applicationId)) {
      throw new Error('Review already submitted for this application');
    }

    const hirer = db.users.find((u) => u.id === hirerId);
    const review: WorkerReview = {
      id: `rev-${Date.now()}`,
      jobId: job.id,
      applicationId: app.id,
      hirerId,
      hirerName: hirer?.name || 'Hirer',
      workerId: app.worker_id,
      rating: Math.min(5, Math.max(1, Math.round(payload.rating))),
      tags: payload.tags,
      comment: payload.comment.trim(),
      paymentSettledConfirmed: true,
      createdAt: new Date().toISOString(),
    };
    db.workerReviews.unshift(review);

    const workerReviews = db.workerReviews.filter((r) => r.workerId === app.worker_id);
    const profIdx = db.workerProfiles.findIndex((p) => p.userId === app.worker_id);
    const baseProfile: WorkerProfile =
      profIdx >= 0
        ? db.workerProfiles[profIdx]
        : {
            userId: app.worker_id,
            skills: [job.skill_key],
            homeState: 'Kerala',
            availableToday: true,
            averageRating: 0,
            totalRatings: 0,
            ratingBreakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
            topTags: [],
          };

    const updatedProfile = recalcProfile(baseProfile, workerReviews);
    if (profIdx >= 0) {
      db.workerProfiles[profIdx] = updatedProfile;
    } else {
      db.workerProfiles.push(updatedProfile);
    }

    saveDB(db);
    return { review, profile: updatedProfile };
  },

  getWorkerReviews(workerId: number): {
    worker: Omit<User, 'password_hash'> | null;
    profile: WorkerProfile;
    reviews: WorkerReview[];
  } {
    const db = loadDB();
    const user = this.getUserById(workerId);
    const profile = db.workerProfiles.find((p) => p.userId === workerId) || {
      userId: workerId,
      skills: [],
      homeState: 'Kerala',
      availableToday: true,
      averageRating: 0,
      totalRatings: 0,
      ratingBreakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
      topTags: [],
    };
    const reviews = db.workerReviews
      .filter((r) => r.workerId === workerId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return { worker: user, profile, reviews };
  },

  // =========================================================================
  // WORKER SAFETY, COMPLAINT & DISPUTE RESOLUTION SYSTEM
  // =========================================================================

  createComplaint(
    workerId: number,
    payload: {
      applicationId: number;
      jobId: number;
      category: ComplaintCategory;
      description: string;
      expectedResolution: string;
      evidenceUrl?: string;
      evidenceName?: string;
      evidenceType?: string;
      anonymousDisplay?: boolean;
      idempotencyKey?: string;
    }
  ): EnrichedComplaint {
    const db = loadDB();

    const app = db.applications.find(
      (a) => a.id === payload.applicationId && a.job_id === payload.jobId
    );
    if (!app) {
      throw new Error('Selected job application was not found');
    }
    if (app.worker_id !== workerId) {
      throw new Error('Only the worker associated with this job application can submit a complaint');
    }

    const job = db.jobs.find((j) => j.id === app.job_id);
    if (!job) {
      throw new Error('Associated job record not found');
    }

    if (!COMPLAINT_CATEGORIES.includes(payload.category)) {
      throw new Error('Please choose a valid complaint category');
    }
    if (!payload.description || payload.description.trim().length < 10) {
      throw new Error('Please enter at least 10 characters describing the problem');
    }
    if (!payload.expectedResolution || payload.expectedResolution.trim().length < 3) {
      throw new Error('Please specify your expected resolution');
    }

    const safeEvidence = validateEvidenceDataUrl(payload.evidenceUrl);

    if (
      payload.idempotencyKey &&
      db.complaints.some(
        (c) => c.worker_id === workerId && c.idempotency_key === payload.idempotencyKey
      )
    ) {
      throw new Error('This complaint has already been submitted');
    }

    const nowMs = Date.now();
    const recentDup = db.complaints.some(
      (c) =>
        c.worker_id === workerId &&
        c.application_id === payload.applicationId &&
        c.category === payload.category &&
        nowMs - new Date(c.created_at).getTime() < 60_000
    );
    if (recentDup) {
      throw new Error('Duplicate submission prevented. Your complaint was already saved.');
    }

    const nextId = db.complaints.reduce((m, c) => Math.max(m, c.id), 0) + 1;
    const complaintCode = `CMP-${1000 + nextId}`;
    const nowIso = new Date().toISOString();

    const newComplaint: Complaint = {
      id: nextId,
      complaint_code: complaintCode,
      worker_id: workerId,
      hirer_id: job.hirer_id,
      job_id: job.id,
      application_id: app.id,
      category: payload.category,
      description: payload.description.trim().slice(0, 2000),
      expected_resolution: payload.expectedResolution.trim().slice(0, 500),
      evidence_url: safeEvidence,
      evidence_name: payload.evidenceName?.trim().slice(0, 160) || '',
      evidence_type: payload.evidenceType?.trim().slice(0, 64) || '',
      anonymous_display: Boolean(payload.anonymousDisplay),
      status: 'delivered',
      resolution_notes: '',
      admin_notes: '',
      idempotency_key: payload.idempotencyKey || '',
      created_at: nowIso,
      updated_at: nowIso,
    };
    db.complaints.unshift(newComplaint);

    const nextHistId = db.complaintStatusHistory.reduce((m, h) => Math.max(m, h.id), 0) + 1;
    db.complaintStatusHistory.push(
      {
        id: nextHistId,
        complaint_id: nextId,
        old_status: null,
        new_status: 'submitted',
        changed_by: workerId,
        remarks: 'Complaint submitted by worker',
        created_at: nowIso,
      },
      {
        id: nextHistId + 1,
        complaint_id: nextId,
        old_status: 'submitted',
        new_status: 'delivered',
        changed_by: workerId,
        remarks: 'Delivered directly to job provider account',
        created_at: nowIso,
      }
    );

    const hirer = db.users.find((u) => u.id === job.hirer_id);
    // Notify worker (submitted + delivered)
    pushNotification(db, {
      recipientId: workerId,
      complaintId: nextId,
      title: `Complaint submitted & delivered (${complaintCode})`,
      message: `Delivered to ${hirer?.name || 'Job Provider'} for ${job.skill_key} (${job.district}).`,
      type: 'complaint_delivered',
    });

    // Notify ONLY the responsible hirer
    pushNotification(db, {
      recipientId: job.hirer_id,
      complaintId: nextId,
      title: `New worker complaint (${complaintCode})`,
      message: `${payload.category.replace(/_/g, ' ')} reported on ${job.skill_key} job in ${job.district}.`,
      type: 'new_complaint',
    });

    saveDB(db);
    return hydrateComplaint(db, newComplaint, 'worker', workerId);
  },

  getWorkerComplaints(workerId: number): EnrichedComplaint[] {
    const db = loadDB();
    return db.complaints
      .filter((c) => c.worker_id === workerId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .map((c) => hydrateComplaint(db, c, 'worker', workerId));
  },

  getHirerComplaints(hirerId: number): EnrichedComplaint[] {
    const db = loadDB();
    return db.complaints
      .filter((c) => c.hirer_id === hirerId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .map((c) => hydrateComplaint(db, c, 'hirer', hirerId));
  },

  getAdminComplaints(filters?: {
    category?: ComplaintCategory | 'all';
    district?: DistrictName | 'all';
    hirerId?: number | 'all';
    status?: ComplaintStatus | 'all';
    unansweredOnly?: boolean;
  }): EnrichedComplaint[] {
    const db = loadDB();
    const adminUser = db.users.find((u) => u.role === 'admin');
    const adminId = adminUser?.id || 7;

    return db.complaints
      .filter((c) => {
        const job = db.jobs.find((j) => j.id === c.job_id);
        if (filters?.category && filters.category !== 'all' && c.category !== filters.category) {
          return false;
        }
        if (
          filters?.district &&
          filters.district !== 'all' &&
          job?.district !== filters.district
        ) {
          return false;
        }
        if (filters?.hirerId && filters.hirerId !== 'all' && c.hirer_id !== filters.hirerId) {
          return false;
        }
        if (filters?.status && filters.status !== 'all' && c.status !== filters.status) {
          return false;
        }
        if (
          filters?.unansweredOnly &&
          c.status !== 'submitted' &&
          c.status !== 'delivered'
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .map((c) => hydrateComplaint(db, c, 'admin', adminId));
  },

  acknowledgeComplaint(complaintId: number, hirerId: number): EnrichedComplaint {
    const db = loadDB();
    const idx = db.complaints.findIndex((c) => c.id === complaintId);
    if (idx === -1) throw new Error('Complaint not found');
    const c = db.complaints[idx];
    if (c.hirer_id !== hirerId) throw new Error('Unauthorized');
    if (c.status === 'resolved') throw new Error('Complaint is already resolved');

    if (c.status === 'submitted' || c.status === 'delivered') {
      const oldStatus = c.status;
      const nowIso = new Date().toISOString();
      db.complaints[idx] = { ...c, status: 'acknowledged', updated_at: nowIso };
      const nextHistId = db.complaintStatusHistory.reduce((m, h) => Math.max(m, h.id), 0) + 1;
      db.complaintStatusHistory.push({
        id: nextHistId,
        complaint_id: c.id,
        old_status: oldStatus,
        new_status: 'acknowledged',
        changed_by: hirerId,
        remarks: 'Job provider acknowledged the complaint',
        created_at: nowIso,
      });
      pushNotification(db, {
        recipientId: c.worker_id,
        complaintId: c.id,
        title: `Complaint acknowledged (${c.complaint_code})`,
        message: 'The job provider has opened and acknowledged your complaint.',
        type: 'complaint_acknowledged',
      });
      saveDB(db);
    }

    return hydrateComplaint(db, db.complaints[idx], 'hirer', hirerId);
  },

  respondToComplaint(
    complaintId: number,
    userId: number,
    userRole: UserRole,
    payload: {
      message: string;
      requestAdditionalInfo?: boolean;
      markUnderReview?: boolean;
    }
  ): EnrichedComplaint {
    if (!payload.message || payload.message.trim().length < 2) {
      throw new Error('Please enter a response message');
    }
    const db = loadDB();
    const idx = db.complaints.findIndex((c) => c.id === complaintId);
    if (idx === -1) throw new Error('Complaint not found');
    const c = db.complaints[idx];

    const authorized =
      userRole === 'admin' ||
      (userRole === 'hirer' && c.hirer_id === userId) ||
      (userRole === 'worker' && c.worker_id === userId);
    if (!authorized) throw new Error('Unauthorized');

    const nowIso = new Date().toISOString();
    let responseType: ComplaintResponse['response_type'] = 'message';
    let nextStatus: ComplaintStatus = c.status;

    if (userRole === 'hirer') {
      responseType = payload.requestAdditionalInfo ? 'info_request' : 'message';
      if (c.status !== 'resolved' && c.status !== 'escalated') {
        nextStatus = payload.markUnderReview ? 'under_review' : 'response_submitted';
      }
    } else if (userRole === 'worker') {
      responseType = 'additional_info';
    } else if (userRole === 'admin') {
      responseType = 'admin_note';
      if (payload.markUnderReview && c.status !== 'resolved') {
        nextStatus = 'under_review';
      }
    }

    const nextRespId = db.complaintResponses.reduce((m, r) => Math.max(m, r.id), 0) + 1;
    db.complaintResponses.push({
      id: nextRespId,
      complaint_id: c.id,
      sender_id: userId,
      sender_role: userRole,
      response_type: responseType,
      message: payload.message.trim().slice(0, 1500),
      created_at: nowIso,
    });

    if (nextStatus !== c.status) {
      const nextHistId = db.complaintStatusHistory.reduce((m, h) => Math.max(m, h.id), 0) + 1;
      db.complaintStatusHistory.push({
        id: nextHistId,
        complaint_id: c.id,
        old_status: c.status,
        new_status: nextStatus,
        changed_by: userId,
        remarks: payload.requestAdditionalInfo
          ? 'Job provider requested additional information'
          : userRole === 'admin'
            ? 'Administrator marked under review'
            : 'Job provider submitted a response',
        created_at: nowIso,
      });
    }

    db.complaints[idx] = { ...c, status: nextStatus, updated_at: nowIso };

    if (userRole === 'hirer') {
      pushNotification(db, {
        recipientId: c.worker_id,
        complaintId: c.id,
        title: `Hirer responded (${c.complaint_code})`,
        message: payload.requestAdditionalInfo
          ? 'Job provider requested additional details on your complaint.'
          : 'Job provider submitted a response to your complaint.',
        type: 'hirer_responded',
      });
    } else if (userRole === 'worker') {
      pushNotification(db, {
        recipientId: c.hirer_id,
        complaintId: c.id,
        title: `Worker sent details (${c.complaint_code})`,
        message: 'Worker replied with additional information on the complaint.',
        type: 'worker_replied',
      });
    }

    saveDB(db);
    return hydrateComplaint(db, db.complaints[idx], userRole, userId);
  },

  escalateComplaint(
    complaintId: number,
    userId: number,
    userRole: UserRole,
    reason?: string
  ): EnrichedComplaint {
    const db = loadDB();
    const idx = db.complaints.findIndex((c) => c.id === complaintId);
    if (idx === -1) throw new Error('Complaint not found');
    const c = db.complaints[idx];

    const allowed = userRole === 'admin' || (userRole === 'worker' && c.worker_id === userId);
    if (!allowed) throw new Error('Only the affected worker or administrator can escalate');
    if (c.status === 'resolved') throw new Error('Resolved complaints cannot be escalated');

    const oldStatus = c.status;
    const nowIso = new Date().toISOString();
    db.complaints[idx] = { ...c, status: 'escalated', updated_at: nowIso };

    const nextHistId = db.complaintStatusHistory.reduce((m, h) => Math.max(m, h.id), 0) + 1;
    db.complaintStatusHistory.push({
      id: nextHistId,
      complaint_id: c.id,
      old_status: oldStatus,
      new_status: 'escalated',
      changed_by: userId,
      remarks:
        reason?.trim() ||
        (isComplaintHighSeverity(c.category)
          ? 'High-severity complaint escalated to Safety Administrator'
          : 'Escalated to Safety Administrator for review'),
      created_at: nowIso,
    });

    pushNotification(db, {
      recipientId: c.hirer_id,
      complaintId: c.id,
      title: `Complaint escalated (${c.complaint_code})`,
      message: 'This complaint has been escalated to the Platform Safety Administrator.',
      type: 'complaint_escalated',
    });
    pushNotification(db, {
      recipientId: c.worker_id,
      complaintId: c.id,
      title: `Status: Escalated (${c.complaint_code})`,
      message: 'Your complaint is now escalated for administrator review.',
      type: 'status_changed',
    });

    for (const adm of db.users.filter((u) => u.role === 'admin')) {
      pushNotification(db, {
        recipientId: adm.id,
        complaintId: c.id,
        title: `Escalated alert (${c.complaint_code})`,
        message: `${c.category.replace(/_/g, ' ')} escalated and needs admin action.`,
        type: 'complaint_escalated',
      });
    }

    saveDB(db);
    return hydrateComplaint(db, db.complaints[idx], userRole, userId);
  },

  resolveComplaint(
    complaintId: number,
    userId: number,
    userRole: UserRole,
    resolutionNotes: string,
    adminNotes?: string
  ): EnrichedComplaint {
    if (!resolutionNotes || resolutionNotes.trim().length < 5) {
      throw new Error('Please record resolution details (at least 5 characters)');
    }
    const db = loadDB();
    const idx = db.complaints.findIndex((c) => c.id === complaintId);
    if (idx === -1) throw new Error('Complaint not found');
    const c = db.complaints[idx];

    const allowed = userRole === 'admin' || (userRole === 'hirer' && c.hirer_id === userId);
    if (!allowed) throw new Error('Only the job provider or administrator can resolve');

    const oldStatus = c.status;
    const nowIso = new Date().toISOString();
    const cleanResolution = resolutionNotes.trim().slice(0, 1000);
    const cleanAdminNotes = adminNotes?.trim().slice(0, 1000) || c.admin_notes || '';

    db.complaints[idx] = {
      ...c,
      status: 'resolved',
      resolution_notes: cleanResolution,
      admin_notes: cleanAdminNotes,
      updated_at: nowIso,
    };

    const nextRespId = db.complaintResponses.reduce((m, r) => Math.max(m, r.id), 0) + 1;
    db.complaintResponses.push({
      id: nextRespId,
      complaint_id: c.id,
      sender_id: userId,
      sender_role: userRole,
      response_type: 'resolution',
      message: cleanResolution,
      created_at: nowIso,
    });

    const nextHistId = db.complaintStatusHistory.reduce((m, h) => Math.max(m, h.id), 0) + 1;
    db.complaintStatusHistory.push({
      id: nextHistId,
      complaint_id: c.id,
      old_status: oldStatus,
      new_status: 'resolved',
      changed_by: userId,
      remarks: cleanResolution,
      created_at: nowIso,
    });

    pushNotification(db, {
      recipientId: c.worker_id,
      complaintId: c.id,
      title: `Complaint resolved (${c.complaint_code})`,
      message: cleanResolution.slice(0, 140),
      type: 'complaint_resolved',
    });

    if (userRole === 'admin') {
      pushNotification(db, {
        recipientId: c.hirer_id,
        complaintId: c.id,
        title: `Admin resolved complaint (${c.complaint_code})`,
        message: cleanResolution.slice(0, 140),
        type: 'complaint_resolved',
      });
    }

    saveDB(db);
    return hydrateComplaint(db, db.complaints[idx], userRole, userId);
  },

  updateAdminComplaintNotes(
    complaintId: number,
    adminId: number,
    adminNotes: string,
    markUnderReview: boolean
  ): EnrichedComplaint {
    const db = loadDB();
    const idx = db.complaints.findIndex((c) => c.id === complaintId);
    if (idx === -1) throw new Error('Complaint not found');
    const c = db.complaints[idx];
    const nowIso = new Date().toISOString();
    const nextStatus = markUnderReview && c.status !== 'resolved' ? 'under_review' : c.status;

    if (nextStatus !== c.status) {
      const nextHistId = db.complaintStatusHistory.reduce((m, h) => Math.max(m, h.id), 0) + 1;
      db.complaintStatusHistory.push({
        id: nextHistId,
        complaint_id: c.id,
        old_status: c.status,
        new_status: nextStatus,
        changed_by: adminId,
        remarks: 'Administrator marked under review',
        created_at: nowIso,
      });
      pushNotification(db, {
        recipientId: c.worker_id,
        complaintId: c.id,
        title: `Status: Under Review (${c.complaint_code})`,
        message: 'Platform Safety Administrator is reviewing your complaint.',
        type: 'status_changed',
      });
    }

    db.complaints[idx] = {
      ...c,
      admin_notes: adminNotes.trim().slice(0, 1000),
      status: nextStatus,
      updated_at: nowIso,
    };
    saveDB(db);
    return hydrateComplaint(db, db.complaints[idx], 'admin', adminId);
  },

  getUserNotifications(userId: number): AppNotification[] {
    const db = loadDB();
    return db.notifications
      .filter((n) => n.recipient_id === userId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  },

  getUnreadNotificationCount(userId: number): number {
    const db = loadDB();
    return db.notifications.filter((n) => n.recipient_id === userId && !n.is_read).length;
  },

  markNotificationRead(notificationId: number, userId: number): void {
    const db = loadDB();
    const idx = db.notifications.findIndex(
      (n) => n.id === notificationId && n.recipient_id === userId
    );
    if (idx !== -1) {
      db.notifications[idx].is_read = true;
      saveDB(db);
    }
  },

  markAllNotificationsRead(userId: number): void {
    const db = loadDB();
    let changed = false;
    db.notifications = db.notifications.map((n) => {
      if (n.recipient_id === userId && !n.is_read) {
        changed = true;
        return { ...n, is_read: true };
      }
      return n;
    });
    if (changed) saveDB(db);
  },
};
