// «تجهيز العيادة» (spec A-13 criterion 14, OD-329; slice A-13-02): what a new clinic still lacks,
// worked out from the whole clinic's data and stored nowhere. Its owner's alone; null once done.
import type { HomeSetup } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { currenciesWithoutRate, doctorRows, hasPricedService } from '../billing/index.ts';
import { activeTypes, anyHours } from '../scheduling/index.ts';
import { type Reader, where } from './home-reader.ts';

export async function setupOf(tx: Tx, r: Reader): Promise<HomeSetup | null> {
  if (where(r, ['owner'], 'clinic.settings.manage').length === 0) return null;
  const doctors = (await doctorRows(tx)).map((d) => d.memberId);
  const missingRates = await currenciesWithoutRate(tx, r.who.scope.tenantId, r.now);
  const setup: HomeSetup = {
    doctor: doctors.length > 0,
    hours: await anyHours(tx, doctors, r.now),
    appointmentType: (await activeTypes(tx)).length > 0,
    pricedService: await hasPricedService(tx),
    rates: missingRates.length === 0,
    missingRates,
  };
  const done =
    setup.doctor && setup.hours && setup.appointmentType && setup.pricedService && setup.rates;
  return done ? null : setup;
}
