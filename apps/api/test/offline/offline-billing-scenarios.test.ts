// Spec A-06 criteria 27, 28, 48 (slice A-06-08, spike S1's billing scenarios): two reception
// devices work two hours offline, each issuing five invoices and taking their payments with its
// own provisional numbers (both start at 1), then sync one after the other. Every command is
// applied exactly once (a repeat answers `replayed`), every final number is unique and each device
// is told the final number of every invoice and receipt it printed; each drawer holds its own
// sales. A reference is the member's own: a command naming another member's command, or an id the
// clinic does not hold, writes nothing.
import type { OfflineCommandResult } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { visitOf } from '../billing/invoices-support.ts';
import { moveTo } from '../queue/support.ts';
import {
  type CashWorld,
  cashWorld,
  type Desk,
  deskFor,
  deskSync,
  freshId,
  invoiceRow,
  issueCmd,
  movementsOf,
  oneFrom,
  payCmd,
  syncFrom,
} from './billing-support.ts';
import type { Cmd } from './commands-support.ts';

let w: CashWorld;
let other: Desk;
const deskCmds: Cmd[] = [];
const otherCmds: Cmd[] = [];

/** Five visits issued and paid by one device, provisional numbers 1..5 for each kind. */
async function twoHours(times: readonly string[], desk?: Desk): Promise<Cmd[]> {
  const out: Cmd[] = [];
  for (const [i, time] of times.entries()) {
    const { patientId, appointmentId } = await visitOf(w, time);
    const issue = issueCmd(
      w,
      {
        patientRef: patientId,
        appointmentId,
        lines: [{ serviceId: w.services.visit, unitPrice: '150000' }],
        provisionalNumber: i + 1,
      },
      desk?.snap,
    );
    const pay = payCmd(
      w,
      {
        invoiceRefs: [issue.commandId],
        tenders: [{ currency: 'SYP', amount: '150000' }],
        dueSeen: '150000',
        provisionalNumber: i + 1,
        ...(desk ? { sessionId: desk.session.id } : {}),
      },
      desk?.snap,
    );
    out.push(issue, pay);
  }
  return out;
}

beforeAll(async () => {
  w = await cashWorld(2026_12_146);
  other = await deskFor(w, (await w.day.member('receptionist')).cookie);
  // The visits are booked before the clock moves (a start in the past is refused).
  deskCmds.push(...(await twoHours(['09:00', '09:10', '09:20', '09:30', '09:40'])));
  otherCmds.push(...(await twoHours(['10:00', '10:10', '10:20', '10:30', '10:40'], other)));
  await moveTo(w.day, '11:00');
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

let fromDesk: OfflineCommandResult[] = [];
let fromOther: OfflineCommandResult[] = [];

describe('two devices, two hours offline', () => {
  it('applies every command once, in upload order', async () => {
    fromDesk = await deskSync(w, deskCmds);
    fromOther = await syncFrom(w, other, otherCmds);
    for (const r of [...fromDesk, ...fromOther]) expect(r.outcome).toBe('applied');
    expect(fromDesk.map((r) => r.commandId)).toEqual(deskCmds.map((c) => c.commandId));
  });

  it('gives unique final numbers and tells each device every one it printed', () => {
    const all = [...fromDesk, ...fromOther];
    const invoices = all.flatMap((r) => (r.remaps.invoiceNumber ? [r.remaps.invoiceNumber] : []));
    const receipts = all.flatMap((r) => (r.remaps.receiptNumber ? [r.remaps.receiptNumber] : []));
    expect(invoices).toHaveLength(10);
    expect(receipts).toHaveLength(10);
    expect(new Set(invoices.map((n) => n.to)).size).toBe(10);
    expect(new Set(receipts.map((n) => n.to)).size).toBe(10);
    for (const list of [fromDesk, fromOther]) {
      expect(list.flatMap((r) => r.remaps.invoiceNumber?.from ?? [])).toEqual([1, 2, 3, 4, 5]);
      expect(list.flatMap((r) => r.remaps.receiptNumber?.from ?? [])).toEqual([1, 2, 3, 4, 5]);
    }
  });

  it('pays every invoice and puts each sale in its own drawer', async () => {
    for (const [list, sessionId] of [
      [fromDesk, w.session.id],
      [fromOther, other.session.id],
    ] as const) {
      for (const r of list.filter((x) => x.remaps.receiptNumber)) {
        expect((await invoiceRow(r.created?.invoiceId ?? '')).state).toBe('paid');
        const moves = await movementsOf(r.created?.receiptId ?? '');
        expect(moves.map((m) => [m.sessionId, m.kind, m.amountMinor])).toEqual([
          [sessionId, 'sale', 150000n],
        ]);
      }
    }
  });

  it('answers a repeat of both uploads with the same results', async () => {
    const again = [...(await deskSync(w, deskCmds)), ...(await syncFrom(w, other, otherCmds))];
    expect(again.every((r) => r.outcome === 'replayed')).toBe(true);
    expect(again.map((r) => r.created)).toEqual([...fromDesk, ...fromOther].map((r) => r.created));
  });
});

describe('references are the member’s own', () => {
  it('refuses another member’s command as a reference, and an id the clinic does not hold', async () => {
    const theirs = deskCmds[0]?.commandId ?? '';
    for (const [ref, code] of [
      [theirs, 'depends_on_failed'],
      [freshId(), 'not_found'],
    ] as const) {
      const r = await oneFrom(
        w,
        other,
        payCmd(
          w,
          {
            invoiceRefs: [ref],
            tenders: [{ currency: 'SYP', amount: '150000' }],
            dueSeen: '150000',
            provisionalNumber: 9,
            sessionId: other.session.id,
          },
          other.snap,
        ),
      );
      expect(r.outcome).toBe('rejected');
      expect(r.rejected?.code).toBe(code);
      expect(r.created).toBeNull();
    }
  });
});
