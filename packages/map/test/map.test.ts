// Slice A-11a-03: «الاتجاهات» per kind of phone, the arrow keys of the pin, and that the style
// asks for nothing but our own tiles.
import { validateStyleMin } from '@maplibre/maplibre-gl-style-spec';
import { describe, expect, it } from 'vitest';
import { mapsLink, moved } from '../src/points.ts';
import { mapStyle } from '../src/style.ts';

const PIN = { lat: 36.21, lng: 37.13 };
const ANDROID = 'Mozilla/5.0 (Linux; Android 11; SM-A125F) Chrome/120.0 Mobile';

describe('mapsLink', () => {
  it('opens the phone’s own map app', () => {
    expect(mapsLink(PIN, ANDROID)).toBe('geo:36.21,37.13?q=36.21,37.13');
    expect(mapsLink(PIN, 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)')).toBe(
      'https://maps.apple.com/?daddr=36.21,37.13',
    );
  });

  it('gives a web address where `geo:` does not open', () => {
    const web = 'https://www.google.com/maps/dir/?api=1&destination=36.21%2C37.13';
    expect(mapsLink(PIN, `${ANDROID} [FB_IAB/FB4A;FBAV/450.0]`)).toBe(web);
    expect(mapsLink(PIN)).toBe(web);
  });
});

describe('moved', () => {
  it('moves by the arrows, further with Shift, and ignores other keys', () => {
    expect(moved(PIN, 'ArrowUp', false)).toEqual({ lat: 36.21002, lng: 37.13 });
    expect(moved(PIN, 'ArrowLeft', true)).toEqual({ lat: 36.21, lng: 37.1298 });
    expect(moved(PIN, 'Enter', false)).toBeNull();
  });
});

describe('mapStyle', () => {
  const colours = {
    land: '#ffffff',
    building: '#ffffff',
    green: '#ffffff',
    water: '#ffffff',
    road: '#ffffff',
    mainRoad: '#ffffff',
    name: '#000000',
    halo: '#ffffff',
  };
  const style = mapStyle('https://site.invalid/{z}/{x}/{y}', colours, 'Shifa Sans Arabic');

  it('is a valid style', () => {
    expect(validateStyleMin(style)).toEqual([]);
  });

  it('fetches our tiles only: no glyphs, no sprite', () => {
    expect(style.glyphs).toBeUndefined();
    expect(style.sprite).toBeUndefined();
    expect(JSON.stringify(style).match(/https?:\/\/[^/"]+/g)).toEqual(['https://site.invalid']);
  });
});
