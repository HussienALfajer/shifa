// Helpers for the A-06-08 offline cash tests: A-06-06's payment world (the base USD, split rates
// SYP 130/128 and TRY 40/39.5, the desk's session open with a float, three services) with the
// desk's device and first snapshot, the billing commands built as a reception device builds them
// from its store, and reads of the rows they wrote, as the superuser.
import { randomUUID } from 'node:crypto';
import type {
  OfflineCommandResult,
  OfflineRateSeen,
  OfflineSnapshot,
  Session,
} from '@shifa/contracts';
import {
  billingDeviceCounter,
  cashMovement,
  cashSession,
  invoice,
  receipt,
  receiptLine,
} from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { asc, eq } from 'drizzle-orm';
import { openSession, type PaymentWorld, paymentWorld } from '../billing/payments-support.ts';
import { PASSWORD, sessionCookie, signIn } from '../identity/support.ts';
import { registered, registerOf } from '../queue/support.ts';
import { type Cmd, cmd, sync } from './commands-support.ts';
import { snapshot } from './support.ts';

export interface CashWorld extends PaymentWorld {
  deviceId: string;
  snap: OfflineSnapshot;
}

export async function cashWorld(seed: number): Promise<CashWorld> {
  const w = await paymentWorld(seed);
  const snap = await snapshot(w.day, w.desk.cookie);
  if (!snap.deviceId) throw new Error('the desk has no device');
  return { ...w, deviceId: snap.deviceId, snap };
}

/** The rates a snapshot holds, as a device sends them (`ratesSeen`). */
export function seenOf(snap: OfflineSnapshot): OfflineRateSeen[] {
  return (snap.billing?.rates.rates ?? []).flatMap((r) =>
    r.current?.receive && r.current.give
      ? [{ rateId: r.current.id, receive: r.current.receive, give: r.current.give }]
      : [],
  );
}

export interface IssueInput {
  patientRef: string;
  lines: { serviceId: string; quantity?: number; unitPrice: string; discount?: unknown }[];
  provisionalNumber: number;
  currency?: string;
  appointmentId?: string | null;
  discount?: { kind: 'amount' | 'percent'; value: string };
  discountReasonCode?: string;
  doctorMemberId?: string;
}

export const issueCmd = (w: CashWorld, input: IssueInput, snap = w.snap): Cmd =>
  cmd(w.day, 'issue_invoice', {
    branchId: w.branchId,
    patientRef: input.patientRef,
    doctorMemberId: input.doctorMemberId ?? w.doctor.membershipId,
    appointmentId: input.appointmentId ?? null,
    lines: input.lines.map((l) => ({ quantity: 1, ...l })),
    currency: input.currency ?? 'SYP',
    provisionalNumber: input.provisionalNumber,
    ratesSeen: seenOf(snap),
    ...(input.discount ? { discount: input.discount } : {}),
    ...(input.discountReasonCode ? { discountReasonCode: input.discountReasonCode } : {}),
  });

export interface PayInput {
  invoiceRefs: string[];
  tenders: { currency: string; amount: string }[];
  dueSeen: string;
  provisionalNumber: number;
  changeCurrencies?: string[];
  residue?: 'rounding' | 'credit';
  /** The patient's credit the device spent, base minor units. */
  useCredit?: string;
  sessionId?: string;
  ratesSeen?: OfflineRateSeen[];
}

export const payCmd = (w: CashWorld, input: PayInput, snap = w.snap): Cmd =>
  cmd(w.day, 'pay', {
    invoiceRefs: input.invoiceRefs,
    sessionId: input.sessionId ?? w.session.id,
    tenders: input.tenders,
    changeCurrencies: input.changeCurrencies ?? [],
    dueSeen: input.dueSeen,
    provisionalNumber: input.provisionalNumber,
    ratesSeen: input.ratesSeen ?? seenOf(snap),
    ...(input.residue ? { residue: input.residue } : {}),
    ...(input.useCredit ? { useCredit: input.useCredit } : {}),
  });

export interface RefundInput {
  receiptRef?: string;
  invoiceRef?: string;
  refundLines?: { currency: string; amount: string }[];
  refundTo?: 'cash' | 'credit';
  provisionalNumber: number;
  sessionId?: string;
}

export const refundCmd = (w: CashWorld, input: RefundInput, snap = w.snap): Cmd =>
  cmd(w.day, 'refund', {
    ...(input.receiptRef ? { receiptRef: input.receiptRef } : {}),
    ...(input.invoiceRef ? { invoiceRef: input.invoiceRef } : {}),
    reasonCode: 'patient_request',
    refundTo: input.refundTo ?? 'cash',
    ...((input.refundTo ?? 'cash') === 'cash'
      ? { sessionId: input.sessionId ?? w.session.id, refundLines: input.refundLines ?? [] }
      : {}),
    provisionalNumber: input.provisionalNumber,
    ratesSeen: seenOf(snap),
  });

/** Uploads the commands from the desk's device. */
export const deskSync = (w: CashWorld, commands: readonly Cmd[]): Promise<OfflineCommandResult[]> =>
  sync(w.day, w.desk.cookie, w.deviceId, commands);

export async function deskOne(w: CashWorld, command: Cmd): Promise<OfflineCommandResult> {
  const [r] = await deskSync(w, [command]);
  if (!r) throw new Error('no result');
  return r;
}

/** Another reception device: its member's cookie, the device, their open session and snapshot. */
export interface Desk {
  cookie: string;
  deviceId: string;
  session: Session;
  snap: OfflineSnapshot;
}

/**
 * Binds a device to `cookie`'s session when it has none, opens the member's cash session in the
 * main branch with the float, and takes the device's first snapshot.
 */
export async function deskFor(w: CashWorld, cookie: string): Promise<Desk> {
  const first = await snapshot(w.day, cookie);
  if (!first.deviceId)
    await registered(w.day.world.app, cookie, `desk-${randomUUID().slice(0, 8)}`);
  const session = await openSession(w, { cookie, userId: '', membershipId: '' });
  const snap = await snapshot(w.day, cookie);
  if (!snap.deviceId) throw new Error('no device');
  return { cookie, deviceId: snap.deviceId, session, snap };
}

/** The member signs in again (a session ends within 12 hours); the cookie. */
export async function signedAgain(w: CashWorld, phone: string): Promise<string> {
  const res = await signIn(w.day.world.app, phone, PASSWORD);
  if (res.statusCode !== 200) throw new Error(`sign-in: ${String(res.statusCode)} ${res.body}`);
  return sessionCookie(res);
}

/** The desk after its member signed in again with the device they had. */
export async function deskAgain(w: CashWorld, phone: string, held: Desk): Promise<Desk> {
  const cookie = await signedAgain(w, phone);
  const bound = await registerOf(w.day.world.app, cookie, {
    label: `desk-${randomUUID().slice(0, 8)}`,
    deviceId: held.deviceId,
  });
  if (bound.statusCode >= 300) throw new Error(`device: ${bound.body}`);
  return { ...held, cookie };
}

/** Uploads the commands from another desk's device. */
export const syncFrom = (w: CashWorld, desk: Desk, commands: readonly Cmd[]) =>
  sync(w.day, desk.cookie, desk.deviceId, commands);

export async function oneFrom(w: CashWorld, desk: Desk, command: Cmd) {
  const [r] = await syncFrom(w, desk, [command]);
  if (!r) throw new Error('no result');
  return r;
}

/** A fresh id that no write holds. */
export const freshId = () => randomUUID();

const db = () => superuserDb(workerDatabaseName());

export async function invoiceRow(id: string) {
  const [row] = await db().select().from(invoice).where(eq(invoice.id, id));
  if (!row) throw new Error('invoice missing');
  return row;
}

export async function receiptRow(id: string) {
  const [row] = await db().select().from(receipt).where(eq(receipt.id, id));
  if (!row) throw new Error('receipt missing');
  return row;
}

export const receiptLinesOf = (id: string) =>
  db()
    .select()
    .from(receiptLine)
    .where(eq(receiptLine.receiptId, id))
    .orderBy(asc(receiptLine.position));

export const movementsOf = (receiptId: string) =>
  db().select().from(cashMovement).where(eq(cashMovement.receiptId, receiptId));

export async function sessionRow(id: string) {
  const [row] = await db().select().from(cashSession).where(eq(cashSession.id, id));
  if (!row) throw new Error('session missing');
  return row;
}

export async function deviceCounter(deviceId: string) {
  const [row] = await db()
    .select()
    .from(billingDeviceCounter)
    .where(eq(billingDeviceCounter.deviceId, deviceId));
  return row ?? null;
}
