// Whole, valid bodies of the two saves of the print module (slice A-08-02); no clinic's words.
import type { SavePrintProfileRequest, SavePrintSettingsRequest } from '@shifa/contracts';

const LAYOUT = {
  paper: 'a5',
  header: 'system',
  topMm: 35,
  bottomMm: 20,
  logo: 'right',
  text: 'normal',
  fileNumber: true,
} as const;

export const printSettingsBody = (expectVersion: number): SavePrintSettingsRequest => ({
  expectVersion,
  branding: {
    printedName: 'عيادة تجريبية',
    secondLine: null,
    footer: null,
    showAddress: true,
    showPhones: true,
    logo: null,
  },
  layouts: { prescription: LAYOUT, report: { ...LAYOUT, paper: 'a4' } },
  branches: [],
});

export const printProfileBody = (expectVersion: number): SavePrintProfileRequest => ({
  expectVersion,
  title: 'dr',
  specialty: 'طب عام',
  licenceKind: 'licence',
  licence: null,
  defaultSigning: 'hand',
});
