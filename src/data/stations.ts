import type { RadioStation } from '../types/radio';
import stationsData from './stations.json';

export const STATIONS: RadioStation[] = stationsData as RadioStation[];

const STATION_BY_ID = new Map<string, RadioStation>(
  STATIONS.map((station) => [station.id, station]),
);

export function getStationById(id: string): RadioStation | undefined {
  return STATION_BY_ID.get(id);
}
