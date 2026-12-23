// Spec A-08 criteria 28, 29, 35, 51 (slice A-08-02): a clinic that set nothing prints with its own
// name; the owner's save is whole, over the version read; a changed layout is a new version; the
// limits of the empty bands; a stale save answers the page and what changed; the logo is what the
// server drew. Pictures by the upload protocol: a disguised, a broken and a large one are refused.
import { randomBytes } from 'node:crypto';
import { ErrorEnvelope, FILE_RULES, PRINT_RULES } from '@shifa/contracts';
import { startGarage, type TestGarage } from '@shifa/storage/testing';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addBranch } from '../entitlements/support.ts';
import { commitOf, fileRow, sent, sha256, started, startOf } from '../files/support.ts';
import { supportTabOn } from '../patients/reads-support.ts';
import { type DayWorld, dayWorld, type Member } from '../queue/support.ts';
import { printSettingsBody } from './bodies.ts';
import { signed } from './images.ts';
import {
  auditOf,
  codeOf,
  layoutRows,
  logoOf,
  savedSettings,
  saveSettings,
  sentLogo,
  settingsOf,
  settingsRaw,
} from './support.ts';

let garage: TestGarage;
let w: DayWorld;
let owner: string;
let doctor: Member;

beforeAll(async () => {
  garage = await startGarage();
  w = await dayWorld(2027_02_04, { storage: garage.config });
  owner = w.clinic.owner.cookie;
  doctor = await w.doctor();
}, 240_000);

afterAll(async () => {
  await w.world.app.app.close();
  await garage.stop();
});

const issuesOf = (body: string) =>
  ErrorEnvelope.parse(JSON.parse(body)).error.details?.map((d) => [d.path, d.reason]);

describe('the letterhead and the layouts', () => {
  it('are the clinic’s name and the defaults before the first save', async () => {
    const page = await settingsOf(w, owner);
    expect(page.version).toBe(0);
    expect(page.branding).toMatchObject({ secondLine: null, footer: null, logo: null });
    expect(page.branding.printedName.length).toBeGreaterThan(0);
    expect(page.layouts.prescription).toMatchObject({ paper: 'a5', header: 'system', topMm: 35 });
    expect(page.layouts.report.paper).toBe('a4');
    expect(page.branches.map((b) => b.id)).toContain(w.clinic.branchId);
    expect((await logoOf(w, owner)).statusCode).toBe(404);
  });

  it('are the owner’s; a support session reads', async () => {
    expect((await settingsRaw(w, doctor.cookie)).statusCode).toBe(403);
    expect((await saveSettings(w, doctor.cookie, printSettingsBody(0))).statusCode).toBe(403);
    const { tab } = await supportTabOn(w.world, w.clinic);
    expect((await settingsRaw(w, tab)).statusCode).toBe(200);
    expect(codeOf(await saveSettings(w, tab, printSettingsBody(0)))).toBe('support_read_only');
  });

  it('refuse a band out of its limits, a report not on A4 and a branch not the clinic’s', async () => {
    const body = printSettingsBody(0);
    const { prescription, report } = body.layouts;
    const bands = await saveSettings(w, owner, {
      ...body,
      layouts: {
        prescription: { ...prescription, topMm: PRINT_RULES.topMax + 1 },
        report: { ...report, topMm: PRINT_RULES.topMin - 1, bottomMm: PRINT_RULES.bottomMax + 1 },
      },
    });
    expect(bands.statusCode).toBe(400);
    expect(issuesOf(bands.body)).toEqual([
      ['body.layouts.prescription.topMm', 'top_range'],
      ['body.layouts.report.topMm', 'top_range'],
      ['body.layouts.report.bottomMm', 'bottom_range'],
    ]);
    const a5 = { ...body, layouts: { prescription, report: { ...report, paper: 'a5' } } };
    expect((await saveSettings(w, owner, a5)).statusCode).toBe(400);
    const branches = [
      { id: '00000000-0000-4000-8000-0000000000ff', secondLine: null, footer: null },
    ];
    const strange = await saveSettings(w, owner, { ...body, branches });
    expect(issuesOf(strange.body)).toEqual([['body.branches.0.id', 'unknown_branch']]);
    expect((await settingsOf(w, owner)).version).toBe(0);
  });

  it('are saved whole; only a changed layout gets a version; the audit names fields alone', async () => {
    const body = printSettingsBody(0);
    const branches = [
      { id: w.clinic.branchId, secondLine: 'سطر الفرع', footer: 'تذييل\nمن سطرين' },
    ];
    const first = savedSettings(await saveSettings(w, owner, { ...body, branches }));
    expect(first).toMatchObject({ version: 1, branding: { printedName: 'عيادة تجريبية' } });
    expect(first.branches.find((b) => b.id === w.clinic.branchId)).toMatchObject(branches[0] ?? {});
    const next = {
      ...body,
      expectVersion: 1,
      layouts: { ...body.layouts, report: { ...body.layouts.report, text: 'large' } },
    };
    const second = savedSettings(await saveSettings(w, owner, next));
    expect(second).toMatchObject({ version: 2, layouts: { report: { text: 'large' } } });
    // A branch the save left out is as it was.
    expect(second.branches.find((b) => b.id === w.clinic.branchId)?.secondLine).toBe('سطر الفرع');
    const rows = await layoutRows(w.clinic.clinicId);
    expect(rows.map((r) => [r.kind, r.version, r.textSize])).toEqual([
      ['prescription', 1, 'normal'],
      ['report', 1, 'normal'],
      ['report', 2, 'large'],
    ]);
    const audit = await auditOf(w.clinic.clinicId, 'clinic.print_settings_changed');
    expect(audit.at(-1)).toMatchObject({
      targetId: w.clinic.clinicId,
      data: { version: 2, fields: ['layouts.report.text'] },
    });
    expect(JSON.stringify(audit)).not.toContain('سطر');
    // The same page again changes nothing.
    const again = savedSettings(await saveSettings(w, owner, { ...next, expectVersion: 2 }));
    expect(again.version).toBe(2);
  });

  it('answer a stale save with the page now, who saved it and every field changed since', async () => {
    const now = await settingsOf(w, owner);
    const body = printSettingsBody(now.version);
    const with_ = (over: object) => ({
      ...body,
      layouts: now.layouts,
      branding: { ...body.branding, ...over },
    });
    savedSettings(await saveSettings(w, owner, with_({ footer: 'تذييل جديد' })));
    savedSettings(
      await saveSettings(w, owner, {
        ...with_({ footer: 'تذييل جديد', showPhones: false }),
        expectVersion: now.version + 1,
      }),
    );
    const late = await saveSettings(w, owner, with_({ secondLine: 'متأخر' }));
    expect(late.statusCode).toBe(409);
    const { error } = ErrorEnvelope.parse(late.json());
    expect(error.code).toBe('stale');
    expect(error.stale?.updatedByName).toEqual(expect.any(String));
    expect(error.changedFields).toEqual(['branding.footer', 'branding.showPhones']);
    expect(error.printSettings).toMatchObject({
      version: now.version + 2,
      branding: { footer: 'تذييل جديد', secondLine: null },
    });
  });
});

describe('a clinic of many branches', () => {
  it('saves them all at once, and a stale page is told of each', async () => {
    for (let i = 0; i < 12; i += 1) await addBranch(w.clinic.clinicId);
    const before = await settingsOf(w, owner);
    const body = {
      ...before,
      version: undefined,
      expectVersion: before.version,
      branches: before.branches.map(({ id }, i) => ({
        id,
        secondLine: `سطر ${String(i)}`,
        footer: `تذييل ${String(i)}`,
      })),
    };
    expect(savedSettings(await saveSettings(w, owner, body)).branches).toHaveLength(
      before.branches.length,
    );
    const late = ErrorEnvelope.parse((await saveSettings(w, owner, body)).json()).error;
    expect(late.changedFields).toHaveLength(before.branches.length * 2);
  });
});

describe('the logo', () => {
  it('is taken once from the owner’s own upload and answered as the server drew it', async () => {
    const file = await sentLogo(w, owner);
    expect(file).toMatchObject({ mime: 'image/png', width: 800, height: 400 });
    expect(file.previews).toBeUndefined();
    const { version } = await settingsOf(w, owner);
    const body = printSettingsBody(version);
    const logo = { fileId: file.fileId };
    const saved = savedSettings(
      await saveSettings(w, owner, { ...body, branding: { ...body.branding, logo } }),
    );
    expect(saved.branding.logo).toEqual({ fileId: file.fileId, width: 800, height: 400 });
    const shown = await logoOf(w, owner);
    expect(shown.statusCode).toBe(200);
    expect(shown.headers).toMatchObject({
      'content-type': 'image/png',
      'cache-control': 'no-store',
      'content-security-policy': "default-src 'none'",
      'x-content-type-options': 'nosniff',
    });
    expect((await sharp(shown.rawPayload).metadata()).format).toBe('png');
    expect((await fileRow(file.fileId))?.sha256).toBe(sha256(shown.rawPayload));
    // Kept by a save that sends it back, gone by one that does not.
    const kept = savedSettings(
      await saveSettings(w, owner, {
        ...body,
        expectVersion: saved.version,
        branding: { ...body.branding, logo: saved.branding.logo, footer: 'مع الشعار' },
      }),
    );
    expect(kept.branding.logo?.fileId).toBe(file.fileId);
    savedSettings(await saveSettings(w, owner, { ...body, expectVersion: kept.version }));
    expect((await logoOf(w, owner)).statusCode).toBe(404);
  });

  it('is not a file of another purpose nor one never sent', async () => {
    const { version } = await settingsOf(w, owner);
    const body = printSettingsBody(version);
    const logo = { fileId: '019b0000-0000-7000-8000-000000000001' };
    const res = await saveSettings(w, owner, { ...body, branding: { ...body.branding, logo } });
    expect([res.statusCode, codeOf(res)]).toEqual([404, 'file_not_found']);
    expect((await settingsOf(w, owner)).version).toBe(version);
  });

  it('is sent by the owner alone, as a small picture of the three types', async () => {
    const png = await signed().png().toBuffer();
    const file = { bytes: png, mime: 'image/png', purpose: 'logo' as const };
    const app = w.world.app;
    expect((await startOf(app, doctor.cookie, file)).statusCode).toBe(403);
    for (const mime of ['image/svg+xml', 'application/pdf', 'image/gif']) {
      expect(codeOf(await startOf(app, owner, { ...file, mime }))).toBe('unsupported_type');
    }
    const large = await startOf(app, owner, {
      ...file,
      bytes: randomBytes(FILE_RULES.printImageMaxBytes + 1),
    });
    expect(ErrorEnvelope.parse(large.json()).error).toMatchObject({
      code: 'file_too_large',
      maxBytes: FILE_RULES.printImageMaxBytes,
    });
  });

  it('is refused by its content: a drawing disguised as a picture, a broken picture', async () => {
    const app = w.world.app;
    const commit = async (bytes: Buffer) => {
      const id = await started(app, owner, { bytes, mime: 'image/png', purpose: 'logo' });
      await sent(app, owner, id, bytes);
      const res = await commitOf(app, owner, id);
      expect(await fileRow(id)).toBeUndefined();
      return codeOf(res);
    };
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>');
    expect(await commit(svg)).toBe('unsupported_type');
    expect(await commit((await signed().png().toBuffer()).subarray(0, 60))).toBe('file_unreadable');
  });
});
