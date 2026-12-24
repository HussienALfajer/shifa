// Spec A-08 criterion 32 (slice A-08-04): A-06's invoice and receipts print the clinic's printed name
// and logo; the clinic's own name before any was set; and they print without a logo, soon, while
// the files cannot be read.
import { InvoicePrint } from '@shifa/contracts';
import { startGarage, type TestGarage } from '@shifa/storage/testing';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { printSettingsBody } from '../print/bodies.ts';
import { savedSettings, saveSettings, sentLogo } from '../print/support.ts';
import {
  get,
  issued,
  type PaymentWorld,
  paid,
  paymentWorld,
  payOf,
  printBody,
  printOf,
} from './payments-support.ts';

let garage: TestGarage;
let w: PaymentWorld;

beforeAll(async () => {
  garage = await startGarage();
  w = await paymentWorld(2027_04_03, { storage: garage.config });
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
  await garage.stop();
});

const NAME = 'العيادة كما تُطبع';
const setLogo = async (expectVersion: number) => {
  const logo = { fileId: (await sentLogo(w.day, w.day.owner)).fileId };
  const body = printSettingsBody(expectVersion);
  const branding = { ...body.branding, printedName: NAME, logo };
  savedSettings(await saveSettings(w.day, w.day.owner, { ...body, branding }));
};

it('print the printed name and the logo, and go on without a logo', async () => {
  const { invoice } = await issued(w, '09:00', [{ serviceId: w.services.implant }]);
  const { receipt } = paid(
    await payOf(w, { invoiceIds: [invoice.id], tenders: [{ currency: 'USD', amount: '5000' }] }),
  );
  const slip = async () => printBody(await printOf(w, receipt.id, '80'));
  const sheet = async () => {
    const url = `/billing/invoices/${invoice.id}/print`;
    return InvoicePrint.parse((await get(w.day.world.app, url, w.desk.cookie)).json());
  };
  const before = await slip();
  expect(before.branding).toEqual({ printedName: before.clinicName, logo: null });

  await setLogo(0);
  const logo = expect.stringMatching(/^data:image\/png;base64,/) as string;
  expect((await slip()).branding).toEqual({ printedName: NAME, logo });
  expect((await sheet()).branding).toEqual({ printedName: NAME, logo });

  await setLogo(1);
  await garage.stop();
  const from = performance.now();
  expect((await slip()).branding).toEqual({ printedName: NAME, logo: null });
  expect(performance.now() - from).toBeLessThan(4_000);
});
