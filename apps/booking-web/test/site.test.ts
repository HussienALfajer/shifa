// Slice A-11a-03: the built site against a stand-in API, read as HTML with no script run (spec A-11a
// criterion 12): each state of the approved drawings, the statuses a search engine goes by, the
// way from an old address, and what the site lets through to the API.
import { type ChildProcess, spawn } from 'node:child_process';
import { request } from 'node:http';
import { connect, createServer } from 'node:net';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CLINIC, type FakeApi, NAMES, startFakeApi } from './fake-api.ts';

const APP = join(import.meta.dirname, '..');
const DIST = '.next/test';
const SITE = 'shifa.invalid';
let api: FakeApi;
let server: ChildProcess;
let port = 0;

const freePort = () =>
  new Promise<number>((resolve) => {
    const probe = createServer();
    probe.listen(0, '127.0.0.1', () => {
      const found = (probe.address() as { port: number }).port;
      probe.close(() => {
        resolve(found);
      });
    });
  });

interface Answer {
  status: number;
  headers: Record<string, string | string[] | undefined>;
  html: string;
  /** What a person reads: no tags, no scripts, no direction marks. */
  words: string;
}

/** fetch() does not let a test name the host. */
function get(host: string, path = '/', more: { method?: string; agent?: string } = {}) {
  return new Promise<Answer>((resolve, reject) => {
    const sent = request(
      {
        host: '127.0.0.1',
        port,
        path,
        method: more.method ?? 'GET',
        headers: { host, 'user-agent': more.agent ?? 'test', cookie: 'left=over' },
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
    sent.end();
  });
}
const clinic = (address: string, path?: string, agent?: string) =>
  get(`${address}.${SITE}`, path, agent === undefined ? {} : { agent });

const run = (script: string, env: Record<string, string> = {}) =>
  spawn(process.execPath, [script], {
    cwd: APP,
    env: { ...process.env, SHIFA_SITE_DIST: DIST, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

beforeAll(async () => {
  const build = run('scripts/build.mjs');
  let log = '';
  build.stdout.on('data', (d) => (log += String(d)));
  build.stderr.on('data', (d) => (log += String(d)));
  const code = await new Promise((resolve) => build.on('close', resolve));
  if (code !== 0) throw new Error(`next build failed:\n${log}`);
  api = await startFakeApi();
  port = await freePort();
  // The folder the image holds, not `next start`.
  server = run(`${DIST}/standalone/apps/booking-web/server.js`, {
    PORT: String(port),
    // The image's value; with 127.0.0.1 Next takes its own rewrites for another server's.
    HOSTNAME: '0.0.0.0',
    BOOKING_WEB_URL: `https://${SITE}`,
    SHIFA_API_URL: api.url,
  });
  for (let i = 0; i < 100; i++) {
    const up = await get(SITE, '/robots.txt').then(
      (a) => a.status === 200,
      () => false,
    );
    if (up) return;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error('the site did not start');
}, 180_000);

afterAll(async () => {
  server.kill();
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
  it('shows the nearest days, three times each, and calls to book', async () => {
    const { words, html } = await clinic('yasmin', '/dr-2');
    expect(words).toContain(`د. ${NAMES[1]}`);
    expect(words).toContain('09:15 09:30 10:00');
    expect(words).not.toContain('10:15');
    expect(words).toContain('السعر النهائي في العيادة بعد الفحص.');
    expect(html).toMatch(/<a href="tel:\+963\d+"[^>]*>(?:(?!<\/a>)[\s\S])*احجز موعدًا/);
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
