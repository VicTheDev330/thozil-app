import { DistrictName, SkillKey } from '../types';

export const KERALA_CENTER = { lat: 10.1632, lng: 76.6413 };

export const KERALA_BOUNDS = {
  south: 8.15,
  north: 12.88,
  west: 74.75,
  east: 77.65,
};

export const ALL_14_KERALA_DISTRICTS: DistrictName[] = [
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

export interface DistrictLocationMeta {
  lat: number;
  lng: number;
  sampleTowns: Array<{ name: string; lat: number; lng: number }>;
}

export const DISTRICT_CENTERS: Record<DistrictName, DistrictLocationMeta> = {
  Thiruvananthapuram: {
    lat: 8.5241,
    lng: 76.9366,
    sampleTowns: [
      { name: 'Kazhakkoottam Technopark', lat: 8.5581, lng: 76.8816 },
      { name: 'Thampanoor Central', lat: 8.4875, lng: 76.9525 },
      { name: 'Neyyattinkara Town', lat: 8.4004, lng: 77.087 },
    ],
  },
  Kollam: {
    lat: 8.8932,
    lng: 76.6141,
    sampleTowns: [
      { name: 'Chinnakada Clock Tower', lat: 8.8878, lng: 76.5916 },
      { name: 'Karunagappally', lat: 9.0558, lng: 76.5357 },
      { name: 'Kottarakkara', lat: 9.0056, lng: 76.7831 },
    ],
  },
  Pathanamthitta: {
    lat: 9.2648,
    lng: 76.787,
    sampleTowns: [
      { name: 'Thiruvalla Town', lat: 9.3834, lng: 76.5741 },
      { name: 'Adoor Bypass', lat: 9.1528, lng: 76.7317 },
      { name: 'Pathanamthitta Central', lat: 9.2648, lng: 76.787 },
    ],
  },
  Alappuzha: {
    lat: 9.4981,
    lng: 76.3388,
    sampleTowns: [
      { name: 'Alappuzha Boat Jetty', lat: 9.4946, lng: 76.3312 },
      { name: 'Cherthala Junction', lat: 9.6836, lng: 76.3364 },
      { name: 'Kayamkulam Market', lat: 9.1753, lng: 76.5015 },
    ],
  },
  Kottayam: {
    lat: 9.5916,
    lng: 76.5222,
    sampleTowns: [
      { name: 'Baker Junction Kottayam', lat: 9.5923, lng: 76.5221 },
      { name: 'Pala Town', lat: 9.7111, lng: 76.6826 },
      { name: 'Changanassery', lat: 9.4426, lng: 76.5364 },
    ],
  },
  Idukki: {
    lat: 9.8494,
    lng: 76.9809,
    sampleTowns: [
      { name: 'Thodupuzha Town', lat: 9.8959, lng: 76.7184 },
      { name: 'Kattappana', lat: 9.7573, lng: 77.1157 },
      { name: 'Adimali', lat: 10.0114, lng: 76.9571 },
    ],
  },
  Ernakulam: {
    lat: 9.9816,
    lng: 76.2999,
    sampleTowns: [
      { name: 'Kakkanad Infopark', lat: 10.0102, lng: 76.3619 },
      { name: 'Vyttila Mobility Hub', lat: 9.9675, lng: 76.3186 },
      { name: 'Aluva Town', lat: 10.1076, lng: 76.3516 },
    ],
  },
  Thrissur: {
    lat: 10.5276,
    lng: 76.2144,
    sampleTowns: [
      { name: 'Swaraj Round East', lat: 10.5271, lng: 76.2156 },
      { name: 'Poothole Junction', lat: 10.5197, lng: 76.2007 },
      { name: 'Chalakudy', lat: 10.307, lng: 76.3341 },
    ],
  },
  Palakkad: {
    lat: 10.7867,
    lng: 76.6548,
    sampleTowns: [
      { name: 'Ottapalam Main Rd', lat: 10.7726, lng: 76.3774 },
      { name: 'Kalpathy Junction', lat: 10.7932, lng: 76.6531 },
      { name: 'Chittur Farm Belt', lat: 10.7007, lng: 76.7438 },
    ],
  },
  Malappuram: {
    lat: 11.051,
    lng: 76.0711,
    sampleTowns: [
      { name: 'Manjeri Town', lat: 11.1202, lng: 76.1197 },
      { name: 'Perinthalmanna', lat: 10.976, lng: 76.2259 },
      { name: 'Tirur Railway Station', lat: 10.9149, lng: 75.9219 },
    ],
  },
  Kozhikode: {
    lat: 11.2588,
    lng: 75.7804,
    sampleTowns: [
      { name: 'Mavoor Road Junction', lat: 11.2572, lng: 75.7847 },
      { name: 'Vadakara', lat: 11.6085, lng: 75.5917 },
      { name: 'Feroke', lat: 11.1742, lng: 75.8396 },
    ],
  },
  Wayanad: {
    lat: 11.6854,
    lng: 76.132,
    sampleTowns: [
      { name: 'Kalpetta New Bus Stand', lat: 11.6103, lng: 76.0825 },
      { name: 'Sulthan Bathery', lat: 11.6626, lng: 76.2651 },
      { name: 'Mananthavady', lat: 11.8014, lng: 76.0044 },
    ],
  },
  Kannur: {
    lat: 11.8745,
    lng: 75.3704,
    sampleTowns: [
      { name: 'Kannur Fort Road', lat: 11.8695, lng: 75.3679 },
      { name: 'Thalassery', lat: 11.7491, lng: 75.489 },
      { name: 'Payyanur', lat: 12.0977, lng: 75.1939 },
    ],
  },
  Kasaragod: {
    lat: 12.4996,
    lng: 74.9869,
    sampleTowns: [
      { name: 'Kasaragod New Bus Stand', lat: 12.5015, lng: 74.9885 },
      { name: 'Kanhangad', lat: 12.3338, lng: 75.0912 },
      { name: 'Nileshwaram', lat: 12.2564, lng: 75.1342 },
    ],
  },
};

export interface SkillMarkerStyle {
  hex: string;
  borderHex: string;
  glyphHex: string;
  code: string;
  badgeClass: string;
}

export const SKILL_MARKER_META: Record<SkillKey, SkillMarkerStyle> = {
  mason: {
    hex: '#B45309',
    borderHex: '#78350F',
    glyphHex: '#FFFBEB',
    code: 'MS',
    badgeClass: 'bg-amber-700 text-white',
  },
  painter: {
    hex: '#0284C7',
    borderHex: '#075985',
    glyphHex: '#F0F9FF',
    code: 'PT',
    badgeClass: 'bg-sky-600 text-white',
  },
  plumber: {
    hex: '#0D9488',
    borderHex: '#115E59',
    glyphHex: '#F0FDFA',
    code: 'PL',
    badgeClass: 'bg-teal-600 text-white',
  },
  electrician: {
    hex: '#DC2626',
    borderHex: '#991B1B',
    glyphHex: '#FEF2F2',
    code: 'EL',
    badgeClass: 'bg-red-600 text-white',
  },
  coconut_climber: {
    hex: '#15803D',
    borderHex: '#14532D',
    glyphHex: '#F0FDF4',
    code: 'CC',
    badgeClass: 'bg-green-700 text-white',
  },
  farmhand: {
    hex: '#4D7C0F',
    borderHex: '#365314',
    glyphHex: '#F7FEE7',
    code: 'FH',
    badgeClass: 'bg-lime-700 text-white',
  },
  helper: {
    hex: '#4F46E5',
    borderHex: '#312E81',
    glyphHex: '#EEF2FF',
    code: 'HP',
    badgeClass: 'bg-indigo-600 text-white',
  },
};

export const DISTANCE_FILTER_OPTIONS = [5, 10, 20, 50] as const;

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function formatDistanceKm(km: number): string {
  if (km < 1) {
    return `${Math.max(100, Math.round(km * 1000))} m`;
  }
  return `${km.toFixed(1)} km`;
}

export function getJobCoordinates(job: {
  district: DistrictName;
  latitude?: number | null;
  longitude?: number | null;
}): { lat: number; lng: number; isApproximate: boolean } {
  if (
    typeof job.latitude === 'number' &&
    typeof job.longitude === 'number' &&
    Number.isFinite(job.latitude) &&
    Number.isFinite(job.longitude)
  ) {
    return { lat: job.latitude, lng: job.longitude, isApproximate: false };
  }
  const center = DISTRICT_CENTERS[job.district] || KERALA_CENTER;
  return { lat: center.lat, lng: center.lng, isApproximate: true };
}

export function buildGoogleMapsDirectionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    `${lat.toFixed(6)},${lng.toFixed(6)}`
  )}`;
}

export function validateCoordinates(
  latitude?: number | null,
  longitude?: number | null
): { valid: boolean; error?: string } {
  if (latitude === undefined || latitude === null || longitude === undefined || longitude === null) {
    return { valid: true };
  }
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return { valid: false, error: 'Coordinates must be valid numbers' };
  }
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    return { valid: false, error: 'Coordinates out of valid range' };
  }
  return { valid: true };
}

export function searchKeralaPlacesLocally(query: string): Array<{
  label: string;
  district: DistrictName;
  lat: number;
  lng: number;
}> {
  const q = query.trim().toLowerCase();
  const results: Array<{
    label: string;
    district: DistrictName;
    lat: number;
    lng: number;
  }> = [];

  for (const district of ALL_14_KERALA_DISTRICTS) {
    const meta = DISTRICT_CENTERS[district];
    if (!q || district.toLowerCase().includes(q)) {
      results.push({
        label: `${district} Central`,
        district,
        lat: meta.lat,
        lng: meta.lng,
      });
    }
    for (const town of meta.sampleTowns) {
      if (!q || town.name.toLowerCase().includes(q) || district.toLowerCase().includes(q)) {
        results.push({
          label: `${town.name}, ${district}`,
          district,
          lat: town.lat,
          lng: town.lng,
        });
      }
    }
  }
  return results.slice(0, 10);
}
