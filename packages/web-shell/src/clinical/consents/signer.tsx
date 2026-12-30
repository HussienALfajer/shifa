// Who signs (slice B-02-10; spec B-02c criterion 7): the patient, or somebody for them. Under eighteen a
// father, a mother or a guardian signs; for an adult who cannot, anybody close to them, with the reason.
import type { Schemas } from '@shifa/api-client-ts';
import { Input, Select } from '@shifa/ui';
import type { ReactNode } from 'react';
import { PAIR } from '../plans/ask.tsx';
import { type ConsentsText, GUARDIANS, KIN, type Kin, WHY_NOT, type WhyNot } from './text.ts';

/** The contract's limits. */
const NAME = { min: 2, max: 120 } as const;

export interface Signer {
  readonly name: string;
  readonly relation: Kin | null;
  readonly whyNot: WhyNot | null;
}
export const NOBODY: Signer = { name: '', relation: null, whyNot: null };
/** `patient`: signs for themselves; `guardian`: for one under eighteen; `other`: for one who cannot. */
export type SignsAs = 'patient' | 'guardian' | 'other';

/** The first thing a signature still waits for, in the word that says it; null: nothing. */
export function missingOf(
  signer: Signer,
  as: SignsAs,
  isSigned: boolean,
): 'missName' | 'missKin' | 'missWhy' | 'missInk' | null {
  if (signer.name.trim().length < NAME.min) return 'missName';
  if (as !== 'patient' && signer.relation === null) return 'missKin';
  if (as === 'other' && signer.whyNot === null) return 'missWhy';
  return isSigned ? null : 'missInk';
}

/** As the routes take it. */
export const signerOf = ({ name, relation, whyNot }: Signer, as: SignsAs) =>
  ({
    name: name.trim(),
    relation: as === 'patient' ? null : relation,
    whyNotPatient: as === 'other' ? whyNot : null,
  }) satisfies Schemas['ConsentSignerInput'];

export function SignerFields({
  as,
  signer,
  onChange,
  labels,
  text,
}: {
  as: SignsAs;
  signer: Signer;
  onChange: (next: Signer) => void;
  /** Said to whom reads them: the patient's own page, or a member of the clinic. */
  labels: { name: ReactNode; relation: ReactNode; whyNot: ReactNode };
  text: ConsentsText;
}) {
  const kin: readonly Kin[] = as === 'guardian' ? GUARDIANS : KIN;
  return (
    <div className={as === 'patient' ? 'flex flex-col' : PAIR}>
      <Input
        label={labels.name}
        required
        maxLength={NAME.max}
        autoComplete="off"
        value={signer.name}
        onValueChange={(name) => {
          onChange({ ...signer, name });
        }}
      />
      {as !== 'patient' && (
        <Select
          label={labels.relation}
          required
          items={kin.map((k) => ({ value: k, label: text(`kin_${k}`) }))}
          value={signer.relation}
          onValueChange={(next) => {
            onChange({ ...signer, relation: next as Kin | null });
          }}
        />
      )}
      {as === 'other' && (
        <Select
          label={labels.whyNot}
          required
          items={WHY_NOT.map((w) => ({ value: w, label: text(`why_${w}`) }))}
          value={signer.whyNot}
          onValueChange={(next) => {
            onChange({ ...signer, whyNot: next as WhyNot | null });
          }}
        />
      )}
    </div>
  );
}
