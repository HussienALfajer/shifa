// Finding a doctor over all clinics (spec A-11b criteria 13, 60; ADR-0034; slice A-11b-04): names folded
// as in the clinics' own search, a doctor's name that fits first, then the nearest free time. A page
// keeps the order it began with, which its cursor holds. What is searched for is logged nowhere.
import { Inject, Injectable } from '@nestjs/common';
import {
  type DoctorSearch,
  type DoctorSearchResult,
  FoundDoctor,
  normaliseName,
  PUBLIC_SEARCH_RULES,
  type PublicPlaces,
} from '@shifa/contracts';
import {
  type DoctorFilter,
  doctorPlaces,
  doctorsByIds,
  findClinics,
  findDoctors,
  type ShifaDb,
} from '@shifa/db';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { SHIFA_DB } from '../../platform/database.module.ts';
import { PublicSiteLimiter } from '../public-page/index.ts';

/** What a search keeps of its order: its cursor stays under the contract's length. */
const MOST = 500;
const CLINICS = 10;
const ID_BYTES = 16;

/** Said before a name and in none: «د. أحمد». */
const TITLES = new Set(['د', 'دكتور', 'دكتوره', 'الدكتور', 'الدكتوره', 'dr']);

/** The folded words asked for, without titles and stops. */
export const wordsOf = (text: string): string[] =>
  normaliseName(text)
    .split(/[\s.،,]+/u)
    .filter((w) => w !== '' && !TITLES.has(w));

const collator = new Intl.Collator('ar');
const byName = <T extends { name: string }>(rows: T[]): T[] =>
  rows.sort((a, b) => collator.compare(a.name, b.name));

/** A stored answer as it is now: a free time that has passed since is not promised. */
export function shownDoctor(content: unknown, now: Date): FoundDoctor | null {
  const held = FoundDoctor.safeParse(content);
  if (!held.success) return null;
  return {
    ...held.data,
    branches: held.data.branches.map((b) =>
      b.next?.startsAt !== undefined && Date.parse(b.next.startsAt) < now.getTime()
        ? { ...b, next: null }
        : b,
    ),
  };
}

@Injectable()
export class DoctorSearches {
  readonly #limits = new PublicSiteLimiter();

  constructor(
    @Inject(SHIFA_DB) private readonly db: ShifaDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async search(body: DoctorSearch, ip: string): Promise<DoctorSearchResult> {
    this.#limit(ip);
    if (body.cursor !== undefined)
      return { ...(await this.#page(orderOf(body.cursor))), clinics: [] };
    const filter: DoctorFilter = {
      words: wordsOf(body.text ?? ''),
      cityId: body.city,
      areaId: body.area,
      specialty: body.specialty,
    };
    const [found, clinics] = await Promise.all([
      findDoctors(this.db, filter, MOST),
      findClinics(this.db, filter, CLINICS),
    ]);
    return { ...(await this.#page(found)), clinics };
  }

  async places(ip: string): Promise<PublicPlaces> {
    this.#limit(ip);
    const { cities, areas, specialties } = await doctorPlaces(this.db);
    return {
      cities: byName(cities).map(({ id, name }) => ({
        id,
        name,
        areas: byName(areas.filter((a) => a.cityId === id)).map((a) => ({
          id: a.id,
          name: a.name,
        })),
      })),
      specialties: specialties.sort(),
    };
  }

  #limit(ip: string): void {
    this.#limits.take('reads', this.#limits.keyOf(ip), this.clock.now());
  }

  async #page({ total, ids }: Order): Promise<Omit<DoctorSearchResult, 'clinics'>> {
    const now = this.clock.now();
    const page = ids.slice(0, PUBLIC_SEARCH_RULES.page);
    const rest = ids.slice(PUBLIC_SEARCH_RULES.page);
    const rows = new Map((await doctorsByIds(this.db, page)).map((r) => [r.id, r.content]));
    return {
      // One whose page went meanwhile is left out.
      doctors: page.flatMap((id) => shownDoctor(rows.get(id), now) ?? []),
      total,
      nextCursor: rest.length > 0 ? cursorOf({ total, ids: rest }) : null,
    };
  }
}

interface Order {
  total: number;
  /** Still to be shown, in order. */
  ids: readonly string[];
}

function cursorOf({ total, ids }: Order): string {
  const head = Buffer.alloc(4);
  head.writeUInt32BE(total);
  const body = ids.map((id) => Buffer.from(id.replaceAll('-', ''), 'hex'));
  return Buffer.concat([head, ...body]).toString('base64url');
}

/** 400 for a cursor this search did not write. */
function orderOf(cursor: string): Order {
  const bytes = Buffer.from(cursor, 'base64url');
  const count = (bytes.length - 4) / ID_BYTES;
  if (
    !Number.isInteger(count) ||
    count < 1 ||
    count > MOST ||
    bytes.toString('base64url') !== cursor
  ) {
    throw new RequestValidationError([{ path: 'body.cursor', code: 'custom' }]);
  }
  const ids = Array.from({ length: count }, (_, i) => {
    const at = 4 + i * ID_BYTES;
    const hex = bytes.toString('hex', at, at + ID_BYTES);
    return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
  });
  return { total: bytes.readUInt32BE(0), ids };
}
