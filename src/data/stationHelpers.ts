import type { RadioStation } from '../types/radio';

export type StationCategoryId =
  | 'all'
  | 'favorites'
  | 'pop_80s'
  | 'hiphop_rnb'
  | 'rock_country'
  | 'global_club'
  | 'jazz_talk';

export interface StationCategoryOption {
  id: StationCategoryId;
  label: string;
}

export const STATION_CATEGORIES: readonly StationCategoryOption[] = [
  { id: 'all', label: 'All' },
  { id: 'favorites', label: 'Favorites' },
  { id: 'pop_80s', label: 'Pop & 80s' },
  { id: 'hiphop_rnb', label: 'Hip-Hop & R&B' },
  { id: 'rock_country', label: 'Rock, Metal & Country' },
  { id: 'global_club', label: 'Global & Club' },
  { id: 'jazz_talk', label: 'Jazz, Blues & Talk' },
];

const POP_80S_IDS = new Set(['14', '18', '21']);
const HIPHOP_RNB_IDS = new Set(['12', '16', '19', '24']);
const ROCK_COUNTRY_IDS = new Set(['05', '07', '08', '13', '23']);
const GLOBAL_CLUB_IDS = new Set(['01', '02', '03', '10', '15', '17', '20', '22', '25']);
const JAZZ_TALK_IDS = new Set(['04', '06', '09', '11']);

export function getStationCategory(station: RadioStation): Exclude<StationCategoryId, 'all' | 'favorites'> {
  if (POP_80S_IDS.has(station.id)) return 'pop_80s';
  if (HIPHOP_RNB_IDS.has(station.id)) return 'hiphop_rnb';
  if (ROCK_COUNTRY_IDS.has(station.id)) return 'rock_country';
  if (GLOBAL_CLUB_IDS.has(station.id)) return 'global_club';
  if (JAZZ_TALK_IDS.has(station.id)) return 'jazz_talk';

  const g = station.genre.toLowerCase();
  if (g.includes('pop') || g.includes('synth') || g.includes('ballad')) return 'pop_80s';
  if (g.includes('hip-hop') || g.includes('r&b') || g.includes('trap')) return 'hiphop_rnb';
  if (g.includes('rock') || g.includes('country') || g.includes('metal')) return 'rock_country';
  if (g.includes('jazz') || g.includes('blues') || g.includes('classical') || g.includes('talk')) return 'jazz_talk';
  return 'global_club';
}

export function parseStationFrequencyMhz(frequency: string): number {
  const num = Number.parseFloat(frequency);
  return Number.isFinite(num) ? num : 87.9;
}

export function formatDurationCompact(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return '0m';
  const totalMinutes = Math.round(totalSeconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours <= 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

export function extractSongCountLabel(rawTitle: string): string | null {
  const match = rawTitle.match(/\((\d+)\s+songs?\)/i);
  if (!match) return null;
  return `${match[1]} tracks`;
}
