// The map's style (slice A-11a-03): land, water, greens, buildings, roads and place names from the
// Protomaps schema of our own extract (docs/process/map-tiles.md). Colours are the design tokens
// read from the page, so the map follows the theme; nothing else is fetched.
import type { StyleSpecification } from 'maplibre-gl';

/** The token of each part, as `packages/tokens` names its custom properties. */
const TOKENS = {
  land: '--shifa-color-bg-surface-raised',
  building: '--shifa-color-bg-surface',
  green: '--shifa-color-status-success-bg',
  water: '--shifa-color-status-info-bg',
  road: '--shifa-color-border-default',
  mainRoad: '--shifa-color-border-strong',
  name: '--shifa-color-text-default',
  halo: '--shifa-color-bg-surface',
} as const;

export type MapColours = Record<keyof typeof TOKENS, string>;

export function readColours(element: Element): MapColours {
  const style = getComputedStyle(element);
  return Object.fromEntries(
    Object.entries(TOKENS).map(([part, token]) => [part, style.getPropertyValue(token).trim()]),
  ) as MapColours;
}

const SOURCE = 'syria';
/** The Arabic name, or the one people there use. */
const NAME = ['coalesce', ['get', 'name:ar'], ['get', 'name']] as const;

export function mapStyle(tiles: string, c: MapColours, font: string): StyleSpecification {
  const text = { 'text-font': [font], 'text-field': NAME as never };
  const paint = { 'text-color': c.name, 'text-halo-color': c.halo, 'text-halo-width': 1.5 };
  return {
    version: 8,
    sources: { [SOURCE]: { type: 'vector', tiles: [tiles], maxzoom: 15 } },
    layers: [
      { id: 'land', type: 'background', paint: { 'background-color': c.land } },
      {
        id: 'greens',
        type: 'fill',
        source: SOURCE,
        'source-layer': 'landuse',
        filter: ['in', ['get', 'kind'], ['literal', ['park', 'garden', 'forest', 'wood', 'grass']]],
        paint: { 'fill-color': c.green },
      },
      {
        id: 'water',
        type: 'fill',
        source: SOURCE,
        'source-layer': 'water',
        filter: ['==', ['geometry-type'], 'Polygon'],
        paint: { 'fill-color': c.water },
      },
      {
        id: 'buildings',
        type: 'fill',
        source: SOURCE,
        'source-layer': 'buildings',
        minzoom: 14,
        paint: { 'fill-color': c.building, 'fill-outline-color': c.road },
      },
      {
        id: 'roads',
        type: 'line',
        source: SOURCE,
        'source-layer': 'roads',
        filter: ['in', ['get', 'kind'], ['literal', ['minor_road', 'path', 'other']]],
        minzoom: 13,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': c.road,
          'line-width': ['interpolate', ['linear'], ['zoom'], 13, 1, 18, 10],
        },
      },
      {
        id: 'main-roads',
        type: 'line',
        source: SOURCE,
        'source-layer': 'roads',
        filter: ['in', ['get', 'kind'], ['literal', ['highway', 'major_road']]],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': c.mainRoad,
          'line-opacity': 0.45,
          'line-width': ['interpolate', ['linear'], ['zoom'], 6, 1, 18, 16],
        },
      },
      {
        id: 'road-names',
        type: 'symbol',
        source: SOURCE,
        'source-layer': 'roads',
        minzoom: 14,
        layout: { ...text, 'symbol-placement': 'line', 'text-size': 12 },
        paint,
      },
      {
        id: 'landmarks',
        type: 'symbol',
        source: SOURCE,
        'source-layer': 'pois',
        minzoom: 15,
        layout: { ...text, 'text-size': 12, 'text-max-width': 8 },
        paint,
      },
      {
        id: 'places',
        type: 'symbol',
        source: SOURCE,
        'source-layer': 'places',
        layout: { ...text, 'text-size': 14, 'text-max-width': 8 },
        paint,
      },
    ],
  };
}
