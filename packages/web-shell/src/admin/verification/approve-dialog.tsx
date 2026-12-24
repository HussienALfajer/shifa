// The question before a doctor is verified (slice A-11a-03; `A11VerifyOne` state `approve`, approved
// 2026-12-24; spec A-11a criteria 3, 4): the reviewer sets the specialty from the certificate.
import { VERIFICATION_RULES } from '@shifa/contracts';
import { Button, Dialog, DialogActions, DialogClose, DialogContent, Select } from '@shifa/ui';
import { useState } from 'react';
import { specialtyWord, usePublicPageText } from '../../public-page/text.ts';
import { useVerificationText } from '../../verification/text.ts';
import type { Review, Undecided } from './data.ts';
import { UndecidedNote } from './parts.tsx';

export type Specialty = Parameters<typeof specialtyWord>[1];
const SPECIALTIES: readonly Specialty[] = ['general', 'dental', 'orthopedics'];

export function ApproveDialog({
  review,
  busy,
  undecided,
  onGo,
  onClose,
}: {
  review: Review;
  busy: boolean;
  undecided: Undecided | null;
  onGo: (specialty: Specialty) => void;
  onClose: () => void;
}) {
  const text = useVerificationText();
  const page = usePublicPageText();
  const [specialty, setSpecialty] = useState<Specialty>(review.sent?.specialty ?? 'general');
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent
        title={text('approveTitle', { name: review.sent?.name ?? '' })}
        description={text('approveText')}
        closeLabel={page('close')}
      >
        <Select
          label={text('approveSpecialty')}
          hint={text('approveSpecialtyHint')}
          items={SPECIALTIES.map((value) => ({ value, label: specialtyWord(page, value) }))}
          value={specialty}
          disabled={busy}
          onValueChange={(value) => {
            const next = SPECIALTIES.find((s) => s === value);
            if (next) setSpecialty(next);
          }}
        />
        <p className="m-0 text-caption leading-body text-text-muted">
          {text('approveDeletes', { days: VERIFICATION_RULES.identityDays })}
        </p>
        <UndecidedNote undecided={undecided} />
        <DialogActions>
          <DialogClose>{text('back')}</DialogClose>
          <Button
            variant="primary"
            loading={busy}
            onClick={() => {
              onGo(specialty);
            }}
          >
            {text('approveGo')}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
