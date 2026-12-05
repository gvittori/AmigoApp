export type ReportType = 'MY_PET' | 'FOUND_PET';

export type DogStatus = 'LOST' | 'FOUND' | 'RESOLVED';

export type PetSpecies = 'PERRO' | 'GATO';

export type UserRole = 'standard' | 'business' | 'admin';

export const PET_COLORS = [
  'Blanco',
  'Negro',
  'Marrón',
  'Canela',
  'Gris',
  'Atigrado',
  'Naranja',
] as const;

export type PetColor = (typeof PET_COLORS)[number];

export const AGE_GROUPS = [
  'Cachorro',
  'Joven',
  'Adulto',
  'Senior',
  'Desconocida',
] as const;

export type AgeGroup = (typeof AGE_GROUPS)[number];

export const normalizeAgeGroup = (raw: unknown): AgeGroup => {
  if (typeof raw === 'string' && (AGE_GROUPS as readonly string[]).includes(raw)) {
    return raw as AgeGroup;
  }
  return 'Desconocida';
};

export const normalizeColorArray = (raw: unknown): string[] => {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .slice(0, 2);
};

export const suggestAgeGroupFromBirthDate = (birthDateStr?: string | null): AgeGroup => {
  if (!birthDateStr) return 'Desconocida';
  const birth = new Date(`${birthDateStr}T00:00:00`);
  if (isNaN(birth.getTime())) return 'Desconocida';

  const now = new Date();
  if (birth > now) return 'Cachorro';

  const months =
    (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth());
  if (months < 12) return 'Cachorro';
  if (months < 36) return 'Joven';
  if (months < 96) return 'Adulto';
  return 'Senior';
};

export const formatAgeFromBirthDate = (birthDateStr?: string | null): string | null => {
  if (!birthDateStr) return null;
  const birth = new Date(`${birthDateStr}T00:00:00`);
  if (isNaN(birth.getTime())) return null;

  const now = new Date();
  if (birth > now) return 'Recién nacido';

  let months =
    (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth());
  if (now.getDate() < birth.getDate()) {
    months = Math.max(0, months - 1);
  }
  if (months < 1) return 'Menos de 1 mes';
  if (months < 12) return `${months} ${months === 1 ? 'mes' : 'meses'}`;
  const years = Math.floor(months / 12);
  return `${years} ${years === 1 ? 'año' : 'años'}`;
};

export const DEFAULT_USER_AVATAR =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="32" fill="#fef3c7"/><g fill="none" stroke="#92400e" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="32" cy="24" r="10"/><path d="M16 50c0-8.837 7.163-14 16-14s16 5.163 16 14"/></g></svg>'
  );

export const DEFAULT_PET_FACE_PLACEHOLDER =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#fef3c7"/><g fill="none" stroke="#92400e" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 26l-4-11 10 5a16 16 0 0 1 12 0l10-5-4 11c2.5 3.5 3.5 7.5 2.5 12-1.5 7-7.5 11-14.5 11s-13-4-14.5-11c-1-4.5 0-8.5 2.5-12z"/><circle cx="26" cy="31" r="1.8" fill="#92400e"/><circle cx="38" cy="31" r="1.8" fill="#92400e"/><path d="M29 38l3 2.5L35 38z"/><path d="M32 40.5v2.5"/></g></svg>'
  );

export const DEFAULT_PET_BODY_PLACEHOLDER =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#fef3c7"/><g fill="none" stroke="#92400e" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M14 29c-2-3-2-7 1-9"/><path d="M15 29h23l5-10 4-3 2 5 4 2-2 5-5 2v17"/><path d="M21 38v9"/><path d="M27 38v9"/><path d="M39 38v9"/><path d="M15 29v18"/><path d="M20 38h19"/></g></svg>'
  );

export interface UserProfile {
  id: string;
  email: string;
  username: string;
  role: UserRole;
  phone: string;
  score: number; // rescue stars / points
  avatarUrl: string;
  neighborhood: string;
  password?: string;
}

export interface DogProfile {
  id: string;
  ownerId: string;
  name: string;
  species: PetSpecies;
  breed: string;
  birthDate?: string | null;
  ageGroup: AgeGroup;
  headColor: string[];
  bodyColor: string[];
  takesMedication: boolean;
  isAggressive: boolean;
  photoUrl: string; // Full body photo
  facePhotoUrl?: string; // Face only photo
  noseprintId?: string; // Biometric code eg. NP-8892-MVD
  gender: 'Macho' | 'Hembra' | 'Desconocido';
}

export interface LostDogReport {
  id: string;
  creatorId?: string;
  dogId?: string; // If registered pet
  tempDogPhoto?: string; // If found unregistered pet
  tempFacePhoto?: string; // Face only photo if found
  photoUrl?: string; // Full body photo
  facePhotoUrl?: string; // Face only photo
  fullBodyPhotoUrl?: string; // Full body photo
  reportType: ReportType;
  status: DogStatus;
  species: PetSpecies;
  ageGroup: AgeGroup;
  headColor: string[];
  bodyColor: string[];
  lastKnownLocation: {
    lat: number;
    lng: number;
    neighborhood: string;
    addressText: string;
    crossStreets?: string; // e.g. "entre calle A y calle B"
  };
  radiusKm: number;
  createdAt: string;
  updatedBy: string; // username
  description: string;
  contactPhone: string;
  rewardAmount?: number; // Optional reward
  dogName?: string;
  breed?: string;
  takesMedication?: boolean;
  isAggressive?: boolean;
}

export interface Sighting {
  id: string;
  reportId: string;
  reporterId?: string;
  reporterName: string;
  lat: number;
  lng: number;
  addressText: string;
  notes?: string;
  photoUrl?: string;
  spottedAt: string;
}

export interface BusinessProfile {
  id: string;
  ownerId?: string;
  name: string;
  category: string;
  address: string;
  neighborhood: string;
  phone: string;
  promoCode?: string;
  discountText?: string;
  approved: boolean;
  createdAt?: string;
}

export interface AiChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

export const formatReportDate = (isoDate: string): string => {
  try {
    const d = new Date(isoDate);
    if (isNaN(d.getTime())) return isoDate;
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = String(d.getFullYear()).slice(-2);
    return `${day}/${month}/${year}`;
  } catch {
    return isoDate;
  }
};

export const formatReportDateTime = (isoDate: string): string => {
  try {
    const d = new Date(isoDate);
    if (isNaN(d.getTime())) return isoDate;
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = String(d.getFullYear()).slice(-2);
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    return `${day}/${month}/${year} ${hours}:${minutes}`;
  } catch {
    return isoDate;
  }
};

export type CommunityPostType = 'POST' | 'NEWS';

export interface CommunityPostAuthor {
  id: string;
  username: string;
  avatarUrl: string;
  role: UserRole;
  neighborhood?: string;
  businessName?: string;
}

export interface CommunityPost {
  id: string;
  authorId: string;
  postType: CommunityPostType;
  title?: string | null;
  content: string;
  isPinned: boolean;
  likesCount: number;
  commentsCount: number;
  likedByMe: boolean;
  createdAt: string;
  author?: CommunityPostAuthor;
}

export interface CommunityPostComment {
  id: string;
  postId: string;
  authorId: string;
  content: string;
  createdAt: string;
  author?: CommunityPostAuthor;
}

export const formatRelativeTime = (isoDate: string): string => {
  try {
    const d = new Date(isoDate);
    if (isNaN(d.getTime())) return isoDate;
    const diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
    if (diffSec < 60) return 'Ahora';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `Hace ${diffMin} min`;
    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24) return `Hace ${diffHours} h`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays === 1) return 'Ayer';
    if (diffDays < 7) return `Hace ${diffDays} días`;
    return formatReportDate(isoDate);
  } catch {
    return isoDate;
  }
};

