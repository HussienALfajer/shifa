// Slice A-11a-03: the built site against a stand-in API, read as HTML with no script run (spec A-11a
// criterion 12): each state of the approved drawings, the statuses a search engine goes by, the
// way from an old address, and what the site lets through to the API.
import { request } from 'node:http';
import { connect } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CLINIC, type FakeApi, NAMES, startFakeApi } from './fake-api.ts';
import { newWorld } from './fake-patient.ts';
import { SITE, type Site, startSite } from './serve.ts';

let api: FakeApi;
let site: Site;
let port = 0;

interface Answer {
  status: number;
  headers: Record<string, string | string[] | undefined>;
  html: string;
  /** What a person reads: no tags, no scripts, no direction marks. */
  words: string;
}

interface Asking {
  method?: string;
  agent?: string;
  headers?: Record<string, string>;
  body?: string;
}

/** fetch() does not let a test name the host. */
function get(host: string, path = '/', more: Asking = {}) {
  return new Promise<Answer>((resolve, reject) => {
    const sent = request(
      {
        host: '127.0.0.1',
        port,
        path,
        method: more.method ?? 'GET',
        headers: { host, 'user-agent': more.agent ?? 'test', cookie: 'left=over', ...more.headers },
      },
      (response) => {
        let html = '';
        response.setEncoding('utf8');
        response.on('data', (part: string) => {
          html += part;
        });
        response.on('end', () => {
          const words = html
            .replace(/<(script|style|head)[\s\S]*?<\/\1>/g, ' ')
            .replace(/<[^>]+>/g, ' ')
            .replace(/[\u2066-\u2069]/g, '')
            .replace(/\s+/g, ' ');
          resolve({ status: response.statusCode ?? 0, headers: response.headers, html, words });
        });
      },
    );
    sent.on('error', reject);
    sent.end(more.body);
  });
}
const clinic = (address: string, path?: string, agent?: string) =>
  get(`${address}.${SITE}`, path, agent === undefined ? {} : { agent });

beforeAll(async () => {
  api = await startFakeApi();
  site = await startSite(api.url);
  port = site.port;
});

afterAll(async () => {
  site.close();
  await api.close();
});

describe('the clinic’s page', () => {
  it('names the clinic, its doctors in the API’s order, their times and prices', async () => {
    const { status, words, html } = await clinic('yasmin');
    expect(status).toBe(200);
    expect(html).toContain(`<h1`);
    const places = NAMES.map((n) => words.indexOf(`د. ${n}`));
    expect(places.every((p) => p > 0)).toBe(true);
    expect(places).toEqual([...places].sort((a, b) => a - b));
    expect(words).toContain('الآن 12 · التالي في الحجز 31');
    expect(words).toMatch(/أقرب موعد غدًا \S+ 09:15/);
    expect(words).toContain('المعاينة 150,000 ل.س');
    expect(words).toContain('المعاينة 15 $');
    expect(words).toContain('السعر في العيادة');
    expect(words).toContain('السبت إلى الأربعاء 09:00–13:00، 17:00–20:00');
    expect(words).toContain('الجمعة مغلق');
    expect(words).toContain('مفتوح الآن حتى 23:00');
    expect(words).toContain('قرب صيدلية النيل');
  });

  it('shows one branch’s doctors and hours by a plain link', async () => {
    const { words, html } = await clinic('yasmin', '/?branch=b-2');
    expect(html).toContain('href="/?branch=b-2"');
    expect(words).toContain(NAMES[2]);
    expect(words).not.toContain(NAMES[0]);
    expect(words).toContain('شارع إسكندرون');
    expect(words).not.toContain('شارع النيل');
    // Without a pin the address stands alone.
    expect(words).not.toContain('الاتجاهات');
    expect(words).not.toContain('أظهر الخريطة');
  });

  it('loads no map and no outside address with the page', async () => {
    const { html, headers } = await clinic('yasmin');
    const outside = [...html.matchAll(/(?:src|href)="(https?:\/\/[^"/]+)/g)].map((m) => m[1]);
    // The way there and the share link are the visitor's own press.
    expect(new Set(outside)).toEqual(
      new Set(['https://yasmin.shifa.invalid', 'https://www.google.com', 'https://wa.me']),
    );
    expect(html).not.toContain('maplibre');
    expect(headers['content-security-policy']).toContain("connect-src 'self'");
    expect(headers['set-cookie']).toBeUndefined();
    expect(headers['referrer-policy']).toBe('no-referrer');
  });

  it('is found by a search engine under one address', async () => {
    const { html } = await clinic('yasmin', '/?branch=b-1');
    expect(html).toContain('<link rel="canonical" href="https://yasmin.shifa.invalid"');
    expect(html).not.toContain('noindex');
    expect((await get(SITE, '/robots.txt')).html).toContain('Allow: /');
  });

  it('sends the times after the page when they were not ready (state `slow`)', async () => {
    const { words } = await clinic('slow');
    expect(words).toContain('غدًا');
    expect(words).toContain(NAMES[0]);
  });

  it('says to call when no doctor takes online bookings (state `off`)', async () => {
    const { words } = await clinic('phone');
    expect(words).toContain('الحجز هنا بالهاتف.');
    expect(words).toContain('التفاصيل');
    expect(words).not.toContain('أقرب موعد');
  });

  it('is its one doctor’s page when there is one', async () => {
    const { words, html } = await clinic('single');
    expect(words).toContain('أقرب المواعيد');
    expect(words).not.toContain('كل أطباء العيادة');
    expect((await clinic('single', '/dr-2')).html).toContain(
      '<link rel="canonical" href="https://single.shifa.invalid"',
    );
    expect(html).toContain('<link rel="canonical" href="https://single.shifa.invalid"');
  });

  it('says a stopped page is stopped, and leaves the search engines', async () => {
    const { status, words, html } = await clinic('stopped');
    expect(status).toBe(200);
    expect(words).toContain('صفحة العيادة متوقفة الآن.');
    expect(html).toMatch(/<meta name="robots" content="noindex/);
  });

  it('says so to a doctor’s printed link too, old address or new (criterion 43)', async () => {
    for (const address of ['stopped', 'old-stopped']) {
      const { status, words, html } = await clinic(address, '/dr-1');
      expect(status, address).toBe(200);
      expect(words, address).toContain('صفحة العيادة متوقفة الآن.');
      expect(html, address).toContain('href="tel:');
      expect(html, address).toMatch(/<meta name="robots" content="noindex/);
    }
  });

  it('names the day of the next queue, after a time that comes first', async () => {
    const { words } = await clinic('evening');
    expect(words).toMatch(/الدور \S+ \d+\/\d+(?:\/\d+)? التالي في الحجز 1/);
    expect(words).not.toContain('الدور اليوم');
    const page = await clinic('evening', '/dr-1');
    expect(page.words).toContain('من 09:00 إلى 14:00');
    expect(page.words).not.toContain('الدور اليوم');
    expect(page.words).not.toContain('مفتوح حتى');
  });

  it('offers no booking in a branch that takes none', async () => {
    const { words } = await clinic('mixed', '/?branch=b-2');
    expect(words).toContain('التفاصيل');
    expect(words).not.toContain('جارٍ تحميل');
  });

  it('says a clinic open day and night is open all day', async () => {
    const { words } = await clinic('allday');
    expect(words).toContain('مفتوح طوال اليوم');
    expect(words).toContain('السبت إلى الجمعة طوال اليوم');
    expect(words).not.toContain('00:00');
  });
});

describe('addresses', () => {
  it('answers 404 the same for a name nobody has and a name of no clinic', async () => {
    for (const host of [`nobody.${SITE}`, SITE, 'other.invalid', `a.b.${SITE}`]) {
      const { status, words } = await get(host);
      expect(status, host).toBe(404);
      expect(words, host).toContain('لا صفحة بهذا العنوان');
    }
    for (const path of ['/dr-9', '/s/yasmin', '/none']) {
      const { status, words } = await clinic('yasmin', path);
      expect(status, path).toBe(404);
      expect(words, path).toContain('لا صفحة بهذا العنوان');
    }
  });

  it('asks the API once for what a page begins with', async () => {
    api.seen.length = 0;
    await clinic('single');
    await clinic('yasmin', '/dr-2');
    const lines = api.seen.map((s) => s.line);
    expect(lines).toHaveLength(new Set(lines).size);
    expect(lines).toContain('GET /public/clinics/yasmin/doctors/dr-2');
  });

  it('leads from an old address to the new one, with the doctor', async () => {
    const home = await clinic('old');
    expect([home.status, home.headers['location']]).toEqual([308, 'https://yasmin.shifa.invalid']);
    const doctor = await clinic('old', '/dr-2');
    expect([doctor.status, doctor.headers['location']]).toEqual([
      308,
      'https://yasmin.shifa.invalid/dr-2',
    ]);
  });

  it('answers 500 while the API does not, so nothing is forgotten', async () => {
    expect((await clinic('broken')).status).toBe(500);
  });
});

describe('the doctor’s page', () => {
  it('shows the nearest days, three times each, and books', async () => {
    const { words, html } = await clinic('yasmin', '/dr-2');
    expect(words).toContain(`د. ${NAMES[1]}`);
    expect(words).toContain('09:15 09:30 10:00');
    expect(words).not.toContain('10:15');
    expect(words).toContain('السعر النهائي في العيادة بعد الفحص.');
    expect(html).toMatch(/<a href="\/dr-2\/book\?branch=b-1"[^>]*>(?:(?!<\/a>)[\s\S])*احجز موعدًا/);
  });

  it('shows today’s number (state `queue`)', async () => {
    const { words } = await clinic('yasmin', '/dr-1');
    expect(words).toMatch(/الآن 12 دورك إن حجزت 31 الوقت المتوقع 11:50/);
    expect(words).toContain('مفتوح حتى 13:00');
  });

  it('asks for the branch before any time (state `two`, criterion 31)', async () => {
    const asked = await clinic('yasmin', '/dr-3');
    expect(asked.words).toContain('في أي فرع؟');
    expect(asked.words).not.toContain('أقرب المواعيد');
    const chosen = await clinic('yasmin', '/dr-3?branch=b-2');
    expect(chosen.words).toContain('أقرب المواعيد');
    expect(chosen.words).toContain('في أي فرع؟');
    // A branch it has not is no choice.
    expect((await clinic('yasmin', '/dr-3?branch=b-9')).words).not.toContain('أقرب المواعيد');
  });

  it.each([
    ['full', 'اكتملت أرقام اليوم.'],
    ['none', 'لا وقت متاح حتى'],
    ['phone', 'الحجز بالهاتف'],
    ['slow', 'تعذّرت قراءة الأوقات الآن.'],
  ])('says why nothing can be booked (state `%s`)', async (address, said) => {
    expect((await clinic(address, '/dr-2')).words).toContain(said);
  });

  it('gives no reason and no «موثّق» for a doctor the platform stopped', async () => {
    const { words, html } = await clinic('halted', '/dr-2');
    expect(words).toContain('الحجز عبر الإنترنت متوقف.');
    expect(words).not.toContain('موثّق');
    expect(html).toMatch(/<meta name="robots" content="noindex/);
  });

  it('opens the phone’s own map app', async () => {
    const android = 'Mozilla/5.0 (Linux; Android 11) Chrome/120.0 Mobile';
    const { html } = await clinic('yasmin', '/dr-2', android);
    expect(html).toContain('href="geo:36.2201,37.1211?q=36.2201,37.1211"');
  });
});

describe('the privacy text', () => {
  it('reads at the clinic’s address and at the platform’s', async () => {
    const at = await clinic('yasmin', '/privacy');
    expect(at.words).toContain(CLINIC);
    expect(at.words).toContain('النسخة 1 · تسري من 24/12/2026');
    expect((await get(SITE, '/privacy')).words).toContain('ما يلزم الموعد فقط.');
  });
});

describe('what reaches the API', () => {
  it('takes a photo, a tile and a visit, and nothing else', async () => {
    const photo =
      '/api/public/clinics/yasmin/doctors/dr-2/photo/00000000-0000-4000-8000-000000000001';
    api.seen.length = 0;
    expect((await clinic('yasmin', '/api/public/map/tiles/12/2470/1605')).status).toBe(503);
    await clinic('yasmin', photo);
    const visit = await get(`yasmin.${SITE}`, '/api/public/clinics/yasmin/visits', {
      method: 'POST',
      agent: 'a phone',
    });
    expect(visit.status).toBe(204);
    expect(api.seen.map((s) => s.line)).toEqual([
      'GET /public/map/tiles/12/2470/1605',
      `GET ${photo.slice('/api'.length)}`,
      'POST /public/clinics/yasmin/visits',
    ]);
    expect(api.seen.at(-1)?.agent).toBe('a phone');
    expect(api.seen.every((s) => s.cookie === undefined)).toBe(true);

    api.seen.length = 0;
    for (const path of [
      '/api/public/clinics/yasmin',
      '/api/platform/clinics',
      '/api/auth/sign-in',
      '/api/public/../platform/clinics',
      '/api/public/clinics/yasmin/visits',
    ]) {
      expect((await clinic('yasmin', path)).status, path).toBe(404);
    }
    // Next names the address without its second slash; that one is not served either.
    const twice = await clinic('yasmin', '/api//platform/clinics');
    expect([twice.status, twice.headers['location']]).toEqual([308, '/api/platform/clinics']);
    expect(api.seen).toEqual([]);
  });

  // The edge wrote the header (docs/process/edge.md); the API believes its last entry when it comes
  // from this server, so an address of ours added to it would become every visitor's.
  it('says whose request it is exactly as the edge wrote it, on every way', async () => {
    const headers = { 'x-forwarded-for': '203.0.113.7' };
    const at = `yasmin.${SITE}`;
    for (const [path, method] of [
      ['/', 'GET'],
      ['/dr-2', 'GET'],
      ['/api/public/map/tiles/12/2470/1605', 'GET'],
      ['/api/public/clinics/yasmin/visits', 'POST'],
      ['/api/patient/session', 'GET'],
    ] as const) {
      api.seen.length = 0;
      await get(at, path, { method, headers });
      expect(api.seen.length, path).toBeGreaterThan(0);
      expect(new Set(api.seen.map((s) => s.from)), path).toEqual(new Set(['203.0.113.7']));
    }
  });

  it('answers without the API’s address or cookies', async () => {
    const { headers } = await clinic('yasmin', '/api/public/map/tiles/12/2470/1605');
    expect(headers['set-cookie']).toBeUndefined();
    expect(JSON.stringify(headers)).not.toContain(new URL(api.url).host);
  });

  it('never sends a visitor’s body on, so it cannot be read as another request', async () => {
    const hidden = 'GET /platform/clinics HTTP/1.1\r\nhost: private.invalid\r\n\r\n';
    const start = `GET /api/public/map/tiles/1/1/1 HTTP/1.1\r\nhost: yasmin.${SITE}\r\nconnection: close\r\n`;
    const framed = [
      `${start}content-length: ${String(hidden.length)}\r\n\r\n${hidden}`,
      `${start}transfer-encoding: chunked\r\n\r\n${hidden.length.toString(16)}\r\n${hidden}\r\n0\r\n\r\n`,
    ];
    for (const sent of framed) {
      api.seen.length = 0;
      await new Promise<void>((resolve, reject) => {
        const socket = connect(port, '127.0.0.1', () => socket.write(sent));
        socket.resume();
        socket.on('close', () => {
          resolve();
        });
        socket.on('error', reject);
      });
      expect((await clinic('yasmin', '/api/public/map/tiles/2/2/2')).status).toBe(503);
      expect(api.seen.map((s) => s.line)).toEqual([
        'GET /public/map/tiles/1/1/1',
        'GET /public/map/tiles/2/2/2',
      ]);
    }
  });
});

describe('what a patient’s browser may ask (slice A-11a-05)', () => {
  const HOLD = '00000000-0000-4000-8000-000000000050';
  const JSON_TYPE = { 'content-type': 'application/json' };
  const post = (
    path: string,
    body: string,
    headers: Record<string, string> = {},
    host = 'yasmin',
  ) =>
    get(`${host}.${SITE}`, `/api${path}`, {
      method: 'POST',
      body,
      headers: { ...JSON_TYPE, ...headers },
    });

  it('carries the patient’s two cookies both ways, and no other', async () => {
    api.world = newWorld();
    const cookie = 'theme=dark; __Host-shifa.patient=a; shifa.session=staff; __Host-shifa.proof=b';
    const made = await post('/public/holds', '{"startsAt":"2026-12-26T06:30:00.000Z"}', { cookie });
    expect(made.status).toBe(201);
    expect(api.world.asked[0]?.cookie).toBe('__Host-shifa.patient=a; __Host-shifa.proof=b');
    expect(made.headers['set-cookie']).toEqual([
      '__Host-shifa.proof=device; Path=/; Secure; HttpOnly; SameSite=Lax',
    ]);
    expect(made.headers['cache-control']).toBe('no-store');
  });

  it('refuses another site’s page, a large body and a body that is not JSON', async () => {
    api.world = newWorld();
    const path = '/patient/bookings';
    expect((await post(path, '{}', { origin: 'https://other.invalid' })).status).toBe(403);
    expect((await post(path, '{}', { origin: 'null' })).status).toBe(403);
    expect((await post(path, JSON.stringify({ a: 'x'.repeat(9000) }))).status).toBe(413);
    expect((await post(path, 'a=1', { 'content-type': 'text/plain' })).status).toBe(415);
    expect(api.world.asked).toEqual([]);
    const own = await post('/public/holds', '{}', { origin: `https://yasmin.${SITE}` });
    expect(own.status).toBe(201);
  });

  it('reads the appointments of this address’s clinic, whatever the query says', async () => {
    api.seen.length = 0;
    await clinic('yasmin', '/api/patient/appointments?address=other&cursor=c1&more=1');
    expect(api.seen.map((s) => s.line)).toEqual([
      'GET /patient/appointments?cursor=c1&address=yasmin',
    ]);
  });

  it('serves no other route, method or address', async () => {
    api.seen.length = 0;
    for (const path of [
      '/patient/persons',
      '/patient/consent',
      '/patient/bookings',
      '/patient/appointments/1',
      '/patient/sign-in',
      `/public/holds/${HOLD}/extend`,
    ]) {
      expect((await clinic('yasmin', `/api${path}`)).status, path).toBe(404);
    }
    expect((await get(SITE, '/api/patient/session')).status).toBe(404);
    expect((await get('other.invalid', '/api/patient/session')).status).toBe(404);
    expect(api.seen).toEqual([]);
  });

  it('keeps the booking and «مواعيدي» out of the search engines', async () => {
    for (const path of ['/dr-2/book?branch=b-1', '/my']) {
      const { status, html, words } = await clinic('yasmin', path);
      expect(status, path).toBe(200);
      expect(html, path).toMatch(/<meta name="robots" content="noindex/);
      // Without scripts there is the phone.
      expect(words, path).toMatch(/اتصل|هاتف/);
    }
    // What was booked stays there while the page is stopped.
    expect((await clinic('stopped', '/my')).status).toBe(200);
    expect((await clinic('stopped')).html).toContain('href="/my"');
  });
});
