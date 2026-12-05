import { LostDogReport } from '../types/amigo';

export interface ReportMatch {
  report: LostDogReport;
  score: number;
  distanceKm: number | null;
  reasons: string[];
}

export const calculateGeoDistanceKm = (
  lat1?: number,
  lng1?: number,
  lat2?: number,
  lng2?: number
): number | null => {
  if (
    typeof lat1 !== 'number' ||
    typeof lng1 !== 'number' ||
    typeof lat2 !== 'number' ||
    typeof lng2 !== 'number' ||
    Number.isNaN(lat1) ||
    Number.isNaN(lng1) ||
    Number.isNaN(lat2) ||
    Number.isNaN(lng2)
  ) {
    return null;
  }

  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(1));
};

const normalizeText = (value?: string | null): string =>
  (value || '').trim().toLowerCase();

const isSpecificBreed = (breed?: string | null): boolean => {
  const norm = normalizeText(breed);
  if (!norm) return false;
  return (
    norm !== 'mestizo' &&
    norm !== 'mestizo / criollo' &&
    norm !== 'otro' &&
    norm !== 'desconocida' &&
    !norm.startsWith('gato común europeo')
  );
};

const getOverlappingColors = (a: string[] = [], b: string[] = []): string[] => {
  const bSet = new Set(b.map((c) => normalizeText(c)));
  return a.filter((c) => bSet.has(normalizeText(c)));
};

export const scoreReportMatch = (
  source: LostDogReport,
  candidate: LostDogReport
): ReportMatch | null => {
  if (source.id === candidate.id) return null;
  if (source.status === 'RESOLVED' || candidate.status === 'RESOLVED') return null;
  if (source.species !== candidate.species) return null;

  // Compare MY_PET (LOST) against FOUND_PET (FOUND) and vice versa
  const isLostVsFound =
    (source.reportType === 'MY_PET' && candidate.reportType === 'FOUND_PET') ||
    (source.reportType === 'FOUND_PET' && candidate.reportType === 'MY_PET');
  if (!isLostVsFound) return null;

  let score = 0;
  const reasons: string[] = [];

  // 1. Geographic proximity (lat/lng distance and/or matching neighborhood) — max 35 pts
  const distanceKm = calculateGeoDistanceKm(
    source.lastKnownLocation?.lat,
    source.lastKnownLocation?.lng,
    candidate.lastKnownLocation?.lat,
    candidate.lastKnownLocation?.lng
  );

  let geoPoints = 0;
  if (distanceKm !== null) {
    if (distanceKm <= 1.0) {
      geoPoints = 35;
      reasons.push(`Muy cerca (${distanceKm} km)`);
    } else if (distanceKm <= 3.0) {
      geoPoints = 25;
      reasons.push(`Cerca (${distanceKm} km)`);
    } else if (distanceKm <= 6.0) {
      geoPoints = 15;
      reasons.push(`En la zona (${distanceKm} km)`);
    } else if (distanceKm <= 12.0) {
      geoPoints = 8;
    }
  }

  const n1 = normalizeText(source.lastKnownLocation?.neighborhood);
  const n2 = normalizeText(candidate.lastKnownLocation?.neighborhood);
  if (n1 && n2 && (n1 === n2 || n1.includes(n2) || n2.includes(n1))) {
    if (geoPoints < 20) {
      geoPoints = 20;
      reasons.push(`Mismo barrio (${candidate.lastKnownLocation.neighborhood})`);
    } else if (geoPoints > 0 && !reasons.some((r) => r.includes('barrio'))) {
      reasons.push(`Mismo barrio`);
    }
  }
  score += geoPoints;

  // 2. Head color overlap — max 25 pts
  const headMatches = getOverlappingColors(source.headColor, candidate.headColor);
  if (headMatches.length >= 2 || (headMatches.length === 1 && source.headColor?.length === 1 && candidate.headColor?.length === 1)) {
    score += 25;
    reasons.push(`Color de cabeza: ${headMatches.join(', ')}`);
  } else if (headMatches.length === 1) {
    score += 15;
    reasons.push(`Color de cabeza: ${headMatches[0]}`);
  }

  // 3. Body color overlap — max 25 pts
  const bodyMatches = getOverlappingColors(source.bodyColor, candidate.bodyColor);
  if (bodyMatches.length >= 2 || (bodyMatches.length === 1 && source.bodyColor?.length === 1 && candidate.bodyColor?.length === 1)) {
    score += 25;
    reasons.push(`Color de cuerpo: ${bodyMatches.join(', ')}`);
  } else if (bodyMatches.length === 1) {
    score += 15;
    reasons.push(`Color de cuerpo: ${bodyMatches[0]}`);
  }

  // 4. Age group match (only when both are known) — max 10 pts
  if (
    source.ageGroup &&
    candidate.ageGroup &&
    source.ageGroup !== 'Desconocida' &&
    candidate.ageGroup !== 'Desconocida' &&
    source.ageGroup === candidate.ageGroup
  ) {
    score += 10;
    reasons.push(`Edad: ${candidate.ageGroup}`);
  }

  // 5. Breed match (when specific & non-empty) — max 15 pts
  if (
    isSpecificBreed(source.breed) &&
    isSpecificBreed(candidate.breed) &&
    normalizeText(source.breed) === normalizeText(candidate.breed)
  ) {
    score += 15;
    reasons.push(`Raza: ${candidate.breed}`);
  }

  // Require a meaningful score (>= 30) to surface as "Posible coincidencia"
  if (score < 30) return null;

  return {
    report: candidate,
    score: Math.min(score, 100),
    distanceKm,
    reasons,
  };
};

export const findReportMatches = (
  source: LostDogReport,
  allReports: LostDogReport[]
): ReportMatch[] => {
  return allReports
    .map((candidate) => scoreReportMatch(source, candidate))
    .filter((m): m is ReportMatch => m !== null)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.distanceKm !== null && b.distanceKm !== null) {
        return a.distanceKm - b.distanceKm;
      }
      return 0;
    });
};

export interface UserLostMatchesSummary {
  lostReport: LostDogReport;
  matches: ReportMatch[];
}

export const findMatchesForUserLostReports = (
  userId: string | undefined,
  allReports: LostDogReport[]
): UserLostMatchesSummary[] => {
  if (!userId) return [];
  const userLostReports = allReports.filter(
    (r) =>
      r.creatorId === userId &&
      r.reportType === 'MY_PET' &&
      r.status !== 'RESOLVED'
  );

  return userLostReports
    .map((lostReport) => ({
      lostReport,
      matches: findReportMatches(lostReport, allReports),
    }))
    .filter((item) => item.matches.length > 0);
};
