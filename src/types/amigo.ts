export type ReportType = 'MY_DOG' | 'FOUND_DOG';

export type DogStatus = 'LOST' | 'FOUND' | 'RESOLVED';

export type PetSpecies = 'PERRO' | 'GATO';

export type UserRole = 'standard' | 'business' | 'admin';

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
  age: string;
  takesMedication: boolean;
  isAggressive: boolean;
  photoUrl: string; // Full body photo
  facePhotoUrl?: string; // Face only photo
  noseprintId?: string; // Biometric code eg. NP-8892-MVD
  color: string;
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
