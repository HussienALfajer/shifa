// The curated diagnosis list's shapes (spec A-07 criteria 11, 12, 40, 60; CLN-09; slice A-07-04).
// Arabic and English names are Shifa's own wording of common clinic diagnoses; `code` is the
// ICD-10 (WHO, 2019) code each is filed under.

export interface DiagnosisItem {
  readonly code: string;
  readonly nameAr: string;
  readonly nameEn: string;
  /** Has a side: the picker asks for right, left or both. */
  readonly lateral: boolean;
}

export interface DiagnosisList {
  /** Shown as «2026.1». */
  readonly version: string;
  readonly codeSystem: 'ICD-10';
  readonly codeVersion: '2019';
  readonly items: readonly DiagnosisItem[];
}

/** A diagnosis without a side. */
export const one = (code: string, nameAr: string, nameEn: string): DiagnosisItem => ({
  code,
  nameAr,
  nameEn,
  lateral: false,
});

/** A diagnosis of a paired organ or a limb: its side is asked. */
export const sided = (code: string, nameAr: string, nameEn: string): DiagnosisItem => ({
  code,
  nameAr,
  nameEn,
  lateral: true,
});
