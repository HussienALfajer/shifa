// The invoice drawer's and the payment dialog's reads and writes (slice A-06-11a; screen contract
// rows «الفاتورة» and «الدفع»): keyed beside A-06-10's (`['clinic', tenant, 'billing', …]`), never
// retried or refetched by themselves. Every write carries `commandId` and `deviceTime` where the
// route takes them; a retry after a lost answer sends the same `commandId` (`Command`). Draft
// writes carry `expectVersion`; a 409 `stale` holds the fresh invoice, drawn at once (improvement 7).
// A `billing.invoice` signal for the invoice refetches it (`useInvoiceSignal`).
import type { Schemas } from '@shifa/api-client-ts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useShell } from '../providers.tsx';
import { useQueueSignals } from '../realtime/index.ts';
import type { SessionView } from '../session.ts';
import { billingKey, QUIET } from './data.ts';
import { onDevice, useDeviceBilling } from './device.ts';
import { type BillingOutcome, sendBilling } from './errors.ts';

export type Invoice = Schemas['Invoice'];
export type InvoiceLine = Schemas['InvoiceLine'];
export type InvoiceLineInput = Schemas['InvoiceLineInput'];
export type DiscountInput = Schemas['DiscountInput'];
export type DiscountReasonCode = Schemas['DiscountReasonCode'];
export type BranchService = Schemas['BranchService'];
export type PaymentPreview = Schemas['PaymentPreview'];
export type PaymentPreviewRequest = Schemas['PaymentPreviewRequest'];
export type PaymentRequest = Schemas['PaymentRequest'];
export type PaymentResult = Schemas['PaymentResult'];
export type PaymentTender = Schemas['PaymentTender'];
export type WireCurrency = Invoice['currency'];

export const invoiceKey = (tenantId: string, id: string) =>
  [...billingKey(tenantId), 'invoices', 'one', id] as const;

/** What a member may do in the drawer and the dialog, from the session's keys. */
export interface InvoiceAccess {
  view: boolean;
  charge: boolean;
  aboveLimit: boolean;
  override: boolean;
  /** A support session reads and writes nothing (`support_read_only`). */
  support: boolean;
}

export function invoiceAccess(session: SessionView | null | undefined): InvoiceAccess {
  const has = (key: string) => session?.permissions.includes(key) === true;
  const support = session?.support !== undefined && session.support !== null;
  return {
    view: has('billing.view'),
    charge: has('billing.charge') && !support,
    aboveLimit: has('billing.discount.above_limit') && !support,
    override: has('billing.rates.override') && !support,
    support,
  };
}

/** A write the device may have to send again: its id stays the same until it is answered. */
export interface Command {
  commandId: string;
  deviceTime: string;
}

export const newCommand = (): Command => ({
  commandId: crypto.randomUUID(),
  deviceTime: new Date().toISOString(),
});

/** GET /billing/invoices/:id. */
export function useInvoice(tenantId: string, id: string | null) {
  const { shell } = useShell();
  const device = useDeviceBilling();
  const local = device.active ? device.local?.invoices.find((i) => i.id === id) : undefined;
  const query = useQuery({
    queryKey: invoiceKey(tenantId, id ?? ''),
    queryFn: async (): Promise<Invoice> => {
      const { data, response } = await shell.api.GET('/billing/invoices/{id}', {
        params: { path: { id: id ?? '' } },
      });
      if (!data) throw new InvoiceReadError(response.status);
      return data;
    },
    enabled: id !== null && local === undefined,
    staleTime: 0,
    ...QUIET,
  });
  return onDevice(query, local);
}

export class InvoiceReadError extends Error {
  constructor(readonly status: number) {
    super(`GET /billing/invoices/:id failed (${String(status)})`);
  }
}

/** GET /billing/services?branchId=: the branch's active services («أضف خدمة»). */
export function useBranchServices(tenantId: string, branchId: string, enabled: boolean) {
  const { shell } = useShell();
  const device = useDeviceBilling();
  const local =
    device.active && device.local?.context.branchId === branchId
      ? device.local.services
      : undefined;
  const query = useQuery({
    queryKey: [...billingKey(tenantId), 'services', 'branch', branchId],
    queryFn: async (): Promise<BranchService[]> => {
      const { data } = await shell.api.GET('/billing/services', {
        params: { query: { branchId } },
      });
      if (!data) throw new Error('GET /billing/services failed');
      return data.items;
    },
    enabled: enabled && local === undefined,
    staleTime: 60_000,
    ...QUIET,
  });
  return onDevice(query, local);
}

/** GET /billing/services/frequent: the doctor's four most used services (improvement 6). */
export function useFrequent(
  tenantId: string,
  branchId: string,
  doctorMemberId: string,
  enabled: boolean,
) {
  const { shell } = useShell();
  // Offline the doctor's frequent services are not known: the price list only.
  const device = useDeviceBilling();
  const query = useQuery({
    queryKey: [...billingKey(tenantId), 'services', 'frequent', branchId, doctorMemberId],
    queryFn: async (): Promise<BranchService[]> => {
      const { data } = await shell.api.GET('/billing/services/frequent', {
        params: { query: { branchId, doctorMemberId } },
      });
      if (!data) throw new Error('GET /billing/services/frequent failed');
      return data.items;
    },
    enabled: enabled && !device.active,
    staleTime: 60_000,
    ...QUIET,
  });
  return onDevice<BranchService[]>(query, device.active ? [] : undefined);
}

/** Refetches the invoice on a `billing.invoice` signal for it, and after a failed recovery. */
export function useInvoiceSignal(tenantId: string, id: string | null): void {
  const queryClient = useQueryClient();
  const refetch = () => {
    if (id !== null) void queryClient.invalidateQueries({ queryKey: invoiceKey(tenantId, id) });
  };
  useQueueSignals((signal) => {
    if (signal.kind === 'billing.invoice' && signal.invoiceId === id) refetch();
  }, refetch);
}

export interface OpenTarget {
  patientId: string;
  branchId: string;
  doctorMemberId: string;
  /** Today's appointment: its type's service comes first (criterion 11, gap 8). */
  appointmentId?: string;
}

type Api = ReturnType<typeof useShell>['shell']['api'];

/** The drawer's and the dialog's writes, each answered as a `BillingOutcome`. */
export function invoiceWrites(api: Api) {
  const path = (id: string) => ({ params: { path: { id } } });
  return {
    open: (target: OpenTarget, command: Command): Promise<BillingOutcome<Invoice>> =>
      sendBilling(() => api.POST('/billing/invoices', { body: { ...command, ...target } })),
    save: (
      inv: Invoice,
      body: Omit<Schemas['UpdateInvoiceRequest'], 'expectVersion'>,
    ): Promise<BillingOutcome<Invoice>> =>
      sendBilling(() =>
        api.PUT('/billing/invoices/{id}', {
          ...path(inv.id),
          body: { ...body, expectVersion: inv.version },
        }),
      ),
    currency: (inv: Invoice, currency: WireCurrency): Promise<BillingOutcome<Invoice>> =>
      sendBilling(() =>
        api.POST('/billing/invoices/{id}/currency', {
          ...path(inv.id),
          body: { expectVersion: inv.version, currency },
        }),
      ),
    issue: (inv: Invoice, command: Command): Promise<BillingOutcome<Invoice>> =>
      sendBilling(() =>
        api.POST('/billing/invoices/{id}/issue', {
          ...path(inv.id),
          body: { ...command, expectVersion: inv.version },
        }),
      ),
    labCost: (inv: Invoice, lineId: string, amount: string | null) =>
      sendBilling(() =>
        api.PUT('/billing/invoices/{id}/lines/{lineId}/lab-cost', {
          params: { path: { id: inv.id, lineId } },
          body: { expectVersion: inv.version, amount },
        }),
      ),
    preview: (body: PaymentPreviewRequest): Promise<BillingOutcome<PaymentPreview>> =>
      sendBilling(() => api.POST('/billing/payments/preview', { body })),
    pay: (body: PaymentRequest): Promise<BillingOutcome<PaymentResult>> =>
      sendBilling(() => api.POST('/billing/payments', { body })),
  };
}

/** The lines as the drawer sends them back: each keeps its id, so its price stays (criterion 51). */
export function linesInput(inv: Invoice): InvoiceLineInput[] {
  return inv.lines.map((l) => ({
    id: l.id,
    serviceId: l.serviceId,
    quantity: l.quantity,
    source: l.source,
    discount: l.discount === null ? null : { kind: l.discount.kind, value: l.discount.value },
    labCost: l.labCost === null ? null : l.labCost.minor,
  }));
}

/** The invoice-level discount as the drawer sends it back. */
export function discountInput(inv: Invoice): DiscountInput | null {
  return inv.discount === null ? null : { kind: inv.discount.kind, value: inv.discount.value };
}
