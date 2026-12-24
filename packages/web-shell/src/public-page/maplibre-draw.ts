// The map with its worker file as Vite names it (slice A-11a-03). Imported with `import()` only: its
// chunk is named after this file, which is how the service worker leaves it out of the app shell.
import { type MapOptions, type OpenMap, openMap } from '@shifa/map';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

export const drawMap = (options: Omit<MapOptions, 'tilesUrl' | 'workerUrl'>): OpenMap =>
  openMap({
    ...options,
    tilesUrl: `${window.location.origin}/api/public/map/tiles/{z}/{x}/{y}`,
    workerUrl: new URL(workerUrl, window.location.href).href,
  });
