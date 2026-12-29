// Spec B-01b criteria 11 to 13 (slice B-01-06): the mouth a dentist sent, as its patient's app reads
// it: in the list, the home's count, the paper and the notice, for an app that knows the kind; one that
// does not is told of nothing. Read whole with the paper, so reading opens it and there is no file.
import { InboxList, PaperDetail, PaperList, PatientHome } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { APP_SINCE } from '../clinical/releases-support.ts';
import {
  issuedTeeth,
  sentTeeth,
  signedMouth,
  teethOf,
  withdrawTeethRaw,
} from '../clinical/teeth-papers-support.ts';
import { add, ask, dentalPack, dentist } from '../clinical/teeth-support.ts';
import { onlineWorld } from '../online-booking/support.ts';
import { merged } from '../patients/merge-support.ts';
import { DAY, type Member } from '../queue/support.ts';
import { type FakePush, newsRun, reachable, saveDevice, startFakePush } from './push.ts';
import { type App, type AppWorld, auditOf, ok, said, withApps, withOwnChart } from './support.ts';

const NEW = '0.2.0';
const OLD = '0.1.9';
let push: FakePush;
let w: AppWorld;
let doctor: Member;

beforeAll(async () => {
  push = await startFakePush();
  w = withApps(
    await onlineWorld(2028_04_04, {}, { whatsapp: push.options, patientAppSince: APP_SINCE }),
  );
  doctor = await dentist(w);
  await dentalPack(w, true);
}, 180_000);
afterAll(async () => {
  await w.app.app.close();
  await push.close();
});

const listOf = async (app: App) => PaperList.parse(await app.call('GET', '/patient/papers')).items;
const homeOf = async (app: App) => PatientHome.parse(await app.call('GET', '/patient/home'));
const paperRaw = (app: App, id: string) => app.raw('GET', `/patient/papers/${id}`);
const read = async (app: App, id: string) => PaperDetail.parse(ok(await paperRaw(app, id)));
const newsOf = async (app: App) =>
  InboxList.parse(await app.call('GET', '/patient/inbox')).items.filter(
    (i) => i.event === 'paper_ready',
  );
/** The app of a patient whose mouth was just sent, in version `version`. */
async function sentTo(version: string | undefined = NEW) {
  const own = await withOwnChart(w);
  own.app.browser.version = version;
  const crown = add('crown', 21);
  const visit = await signedMouth(w, doctor, [crown.sent], own.chart.id);
  const { copy, release } = await sentTeeth(w, doctor.cookie, visit.visitId);
  return { ...own, ...visit, crown, copy, release };
}

describe('the mouth in the app', () => {
  it('is a new paper, read as it was sent, opened once read and without a file', async () => {
    const { app, me, link, copy, release, visitId, patientId } = await sentTo();
    expect(release.state).toBe('shown');
    const [paper, ...more] = await listOf(app);
    expect(more).toEqual([]);
    expect(paper).toMatchObject({ kind: 'teeth', personId: me.id, linkId: link.id, isNew: true });
    expect(JSON.stringify(paper)).not.toContain('مغطى');
    const id = paper?.id ?? '';
    const file = await app.raw('GET', `/patient/papers/${id}/file`);
    expect(file.statusCode).toBe(404);
    expect((await listOf(app))[0]?.isNew).toBe(true);
    const detail = await read(app, id);
    expect(detail.mouth).toEqual(copy);
    expect(detail.file).toBeNull();
    expect((await listOf(app))[0]?.isNew).toBe(false);
    // The dentist sees that it was opened, and the opening names no tooth.
    expect((await teethOf(w, doctor.cookie, visitId))?.release.openedAt).not.toBeNull();
    const rows = await auditOf(patientId, 'patient.paper');
    expect(rows).toHaveLength(1);
    expect(JSON.stringify(rows.map((r) => r.data))).not.toMatch(/crown|tooth/);
  });

  it('sent again is new again in the same paper; what is recorded and not sent is not told', async () => {
    const { app, chart, crown, copy } = await sentTo();
    const id = (await listOf(app))[0]?.id ?? '';
    await read(app, id);
    const wrong = ask('mark_wrong', crown.recordId, 21, 1, { wrongReason: 'سن آخر' });
    const { visitId } = await signedMouth(w, doctor, [wrong], chart.id);
    expect((await read(app, id)).mouth).toEqual(copy);
    await sentTeeth(w, doctor.cookie, visitId, 1);
    const items = await listOf(app);
    expect(items).toMatchObject([{ id, kind: 'teeth', isNew: true }]);
    const now = await read(app, id);
    expect(now.mouth?.teeth.every((t) => t.words === '')).toBe(true);
    expect(JSON.stringify(now)).not.toContain('سن آخر');
  });

  it('taken back it is gone at the next request; another account never had it', async () => {
    const { app, visitId } = await sentTo();
    const id = (await listOf(app))[0]?.id ?? '';
    const stranger = await withOwnChart(w);
    stranger.app.browser.version = NEW;
    expect((await paperRaw(stranger.app, id)).statusCode).toBe(404);
    expect(await listOf(stranger.app)).toEqual([]);
    expect((await withdrawTeethRaw(w, doctor.cookie, visitId, 1)).statusCode).toBe(200);
    expect(said(await paperRaw(app, id))).toEqual([410, 'withdrawn']);
    expect(await listOf(app)).toEqual([]);
  });

  it('follows the chart into a merge; the withdrawn one of two is not shown', async () => {
    const { app, chart } = await sentTo();
    const id = (await listOf(app))[0]?.id ?? '';
    const other = await signedMouth(w, doctor, [add('watch', 11).sent]);
    await sentTeeth(w, doctor.cookie, other.visitId);
    await merged(w.world, w.owner, chart.id, other.patientId);
    expect((await listOf(app)).map((p) => p.id)).toEqual([id]);
  });

  it('a printed chart of the mouth is never a paper of the app', async () => {
    const { app, chart } = await withOwnChart(w);
    app.browser.version = NEW;
    await signedMouth(w, doctor, [add('crown', 21).sent], chart.id);
    await issuedTeeth(w, doctor.cookie, chart.id, DAY);
    expect(await listOf(app)).toEqual([]);
  });
});

describe('an app that does not know the kind', () => {
  it.each([[OLD], [undefined], ['x'], ['0.2']])(
    '%s: no line, no count and no paper',
    async (version) => {
      const { app } = await sentTo();
      const id = (await listOf(app))[0]?.id ?? '';
      expect((await homeOf(app)).newPapers).toMatchObject([{ count: 1 }]);
      app.browser.version = version;
      expect(await listOf(app)).toEqual([]);
      expect((await homeOf(app)).newPapers).toEqual([]);
      expect((await paperRaw(app, id)).statusCode).toBe(404);
      expect((await app.raw('GET', `/patient/papers/${id}/file`)).statusCode).toBe(404);
      // Updated, it is there and still new.
      app.browser.version = '1.0.0';
      expect(await listOf(app)).toMatchObject([{ id, isNew: true }]);
    },
  );

  it('gets no notice of it; one that knows it gets one that says nothing', async () => {
    const own = await withOwnChart(w);
    own.app.browser.version = NEW;
    const token = await reachable(own.app, { appVersion: OLD });
    const visit = await signedMouth(w, doctor, [add('crown', 21).sent], own.chart.id);
    await sentTeeth(w, doctor.cookie, visit.visitId);
    await newsRun(w.app);
    expect(await newsOf(own.app)).toEqual([]);
    expect(push.to(token)).toEqual([]);
    await saveDevice(own.app, { pushToken: token, appVersion: NEW });
    const next = await signedMouth(w, doctor, [add('watch', 11).sent], own.chart.id);
    await sentTeeth(w, doctor.cookie, next.visitId, 1);
    await newsRun(w.app);
    const [line, ...more] = await newsOf(own.app);
    expect(more).toEqual([]);
    expect(line?.target?.kind).toBe('paper');
    const [sent, ...again] = push.to(token);
    expect(again).toEqual([]);
    expect(JSON.stringify([sent, line])).not.toMatch(/أسنان|مخطط|تاج|teeth|crown/);
  });
});
