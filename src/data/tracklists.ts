import type { RadioStation, StationTrack } from '../types/radio';
import { STATIONS } from './stations';
import tracklistsData from './tracklists.json';

export const TRACKLISTS_BY_STATION = tracklistsData as Record<string, StationTrack[]>;

export interface TrackSearchHit {
  station: RadioStation;
  track: StationTrack;
}

export interface TrackSearchResult {
  hits: TrackSearchHit[];
  totalCount: number;
}

const STATION_BY_ID = new Map<string, RadioStation>(
  STATIONS.map((station) => [station.id, station]),
);

/**
 * Returns the ordered track/segment timeline for a given station ID.
 */
export function getStationTracks(stationId: string): readonly StationTrack[] {
  return TRACKLISTS_BY_STATION[stationId] ?? [];
}

/**
 * Finds the active timeline entry (track, intro, segment, or placeholder)
 * playing at `timeSec` via binary search.
 */
export function getActiveTimelineEntry(
  stationId: string,
  timeSec: number,
): StationTrack | null {
  const tracks = getStationTracks(stationId);
  if (tracks.length === 0) return null;

  const targetSec = Number.isFinite(timeSec) ? Math.max(0, Math.floor(timeSec)) : 0;
  if (targetSec < tracks[0].startTimeSec) return null;

  let lo = 0;
  let hi = tracks.length - 1;
  let matchIndex = 0;

  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (tracks[mid].startTimeSec <= targetSec) {
      matchIndex = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  return tracks[matchIndex] ?? null;
}

/**
 * Returns the currently playing track ONLY when it is an identified
 * "Song - Artist" entry; returns null for station intros, parts, and placeholders.
 */
export function getIdentifiedNowPlayingTrack(
  stationId: string,
  timeSec: number,
): StationTrack | null {
  const active = getActiveTimelineEntry(stationId, timeSec);
  if (!active || active.kind !== 'track') return null;
  return active;
}

/**
 * Searches identified songs and artists across all stations (or a filtered subset).
 */
export function searchTracksAcrossStations(
  rawQuery: string,
  allowedStationIds?: ReadonlySet<string>,
  limit = 40,
): TrackSearchResult {
  const query = rawQuery.trim().toLowerCase();
  if (!query) {
    return { hits: [], totalCount: 0 };
  }

  const hits: TrackSearchHit[] = [];
  let totalCount = 0;

  for (const station of STATIONS) {
    if (allowedStationIds && !allowedStationIds.has(station.id)) {
      continue;
    }

    const tracks = getStationTracks(station.id);
    for (const track of tracks) {
      if (track.kind !== 'track') continue;

      const titleMatch = track.title.toLowerCase().includes(query);
      const artistMatch = (track.artist ?? '').toLowerCase().includes(query);
      if (!titleMatch && !artistMatch) continue;

      totalCount += 1;
      if (hits.length < limit) {
        hits.push({
          station: STATION_BY_ID.get(station.id) ?? station,
          track,
        });
      }
    }
  }

  return { hits, totalCount };
}
