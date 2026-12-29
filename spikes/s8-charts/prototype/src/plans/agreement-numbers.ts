import { type Cur, numbered } from './model.ts';

export const INVOICES: Readonly<Record<Cur, string>> = {
  USD: numbered('2027-000412'),
  TRY: numbered('2027-000413'),
  SYP: numbered('2027-000414'),
};
