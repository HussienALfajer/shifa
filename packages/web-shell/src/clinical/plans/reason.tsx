// Why a plan, or some of it, stops (slices B-02-03, B-02-08; design/screens/dental-plans/stop,
// stop-light): one of the usual reasons, or the member's own words.
import { Input, Select } from '@shifa/ui';
import { useState } from 'react';
import type { PlansText } from './words.ts';

const REASONS = ['travelled', 'changed', 'impossible', 'other'] as const;
type Reason = (typeof REASONS)[number];
/** The contract's limit. */
export const REASON_MAX = 500;

export function useReason(text: PlansText) {
  const [reason, setReason] = useState<Reason | null>(null);
  const [own, setOwn] = useState('');
  return {
    ...{ reason, setReason, own, setOwn },
    /** As it is kept; empty: none is given yet. */
    why: reason === null ? '' : reason === 'other' ? own.trim() : text(`stop_${reason}`),
  };
}

export function ReasonFields({
  of: { reason, setReason, own, setOwn },
  label,
  hint,
  text,
  onChange,
}: {
  of: ReturnType<typeof useReason>;
  label: string;
  /** Who reads what the member writes. */
  hint?: string | undefined;
  text: PlansText;
  /** Something of it was changed. */
  onChange: () => void;
}) {
  return (
    <>
      <Select
        label={label}
        required
        items={REASONS.map((r) => ({ value: r, label: text(`stop_${r}`) }))}
        value={reason}
        onValueChange={(next) => {
          onChange();
          setReason(next as Reason | null);
        }}
      />
      {reason === 'other' && (
        <Input
          label={text('stopOther')}
          hint={hint}
          required
          dir="auto"
          maxLength={REASON_MAX}
          value={own}
          onValueChange={(next) => {
            onChange();
            setOwn(next);
          }}
        />
      )}
    </>
  );
}
