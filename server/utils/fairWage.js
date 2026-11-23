export const SKILL_KEYS = [
  'mason',
  'painter',
  'plumber',
  'electrician',
  'coconut_climber',
  'farmhand',
  'helper',
];

export const KERALA_DISTRICTS = [
  'Thiruvananthapuram',
  'Kollam',
  'Pathanamthitta',
  'Alappuzha',
  'Kottayam',
  'Idukki',
  'Ernakulam',
  'Thrissur',
  'Palakkad',
  'Malappuram',
  'Kozhikode',
  'Wayanad',
  'Kannur',
  'Kasaragod',
];

export function validateCoordinates(latitude, longitude) {
  if (
    latitude === undefined ||
    latitude === null ||
    latitude === '' ||
    longitude === undefined ||
    longitude === null ||
    longitude === ''
  ) {
    return { latitude: null, longitude: null };
  }
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    throw new Error('Invalid latitude or longitude coordinates');
  }
  return {
    latitude: Number(lat.toFixed(6)),
    longitude: Number(lng.toFixed(6)),
  };
}

export const VALID_PERKS = ['food', 'stay', 'transport'];
export const VALID_LANGS = ['ml', 'hi', 'bn', 'or', 'as', 'en'];
export const VALID_REVIEW_TAGS = ['punctual', 'skilled', 'polite', 'hardworking', 'reliable'];

export const COMPLAINT_CATEGORIES = [
  'unpaid_wages',
  'partial_payment',
  'harassment',
  'unsafe_conditions',
  'fake_job',
  'wrong_wage',
  'work_mismatch',
  'other',
];

export const HIGH_SEVERITY_CATEGORIES = [
  'unpaid_wages',
  'harassment',
  'unsafe_conditions',
];

export const COMPLAINT_STATUSES = [
  'submitted',
  'delivered',
  'acknowledged',
  'under_review',
  'response_submitted',
  'resolved',
  'escalated',
];

export const ALLOWED_EVIDENCE_MIME_PREFIXES = [
  'data:image/jpeg;base64,',
  'data:image/png;base64,',
  'data:image/webp;base64,',
  'data:application/pdf;base64,',
];

export function validateEvidenceUrl(evidenceUrl) {
  if (!evidenceUrl) return '';
  if (typeof evidenceUrl !== 'string') {
    throw new Error('Invalid evidence format');
  }
  const trimmed = evidenceUrl.trim();
  if (!trimmed) return '';
  if (trimmed.length > 2_800_000) {
    throw new Error('Evidence file size exceeds 2MB limit');
  }
  const hasAllowedPrefix = ALLOWED_EVIDENCE_MIME_PREFIXES.some((prefix) =>
    trimmed.startsWith(prefix)
  );
  if (!hasAllowedPrefix) {
    throw new Error('Only JPG, PNG, WebP images or PDF documents are allowed');
  }
  return trimmed;
}

/**
 * Rule-based Kerala Fair-Wage Check (non-AI deterministic threshold):
 * - >= 700 INR/day for helper or farmhand
 * - >= 850 INR/day for skilled trades (mason, painter, plumber, electrician, coconut_climber)
 */
export function evaluateFairWage(skillKey, dailyWage) {
  const wage = Number(dailyWage);
  if (!Number.isFinite(wage) || wage <= 0) return false;
  if (skillKey === 'helper' || skillKey === 'farmhand') {
    return wage >= 700;
  }
  if (SKILL_KEYS.includes(skillKey)) {
    return wage >= 850;
  }
  return false;
}
