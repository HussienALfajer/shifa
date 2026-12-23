// What was chosen in «أضف تشخيصًا» (slice A-07-12; `A07DiagnosisPicker`), with how sure and which side.
import { Badge, Button, SegmentedControl } from '@shifa/ui';
import { SIDE_WORD, useClinicalText } from '../text.ts';
import { type Diagnosis, type NamedDiagnosis, nameOf } from './model.ts';

export type Side = NonNullable<Diagnosis['laterality']>;
export type Certainty = Diagnosis['certainty'];

/** The chosen side among the options of the control, which always shows one. */
const NO_SIDE = 'none';
const SIDES = ['right', 'left', 'both'] as const;

export const CERTAINTY_WORD = {
  confirmed: 'diagnosisConfirmed',
  provisional: 'diagnosisProvisional',
} as const;

export function Chosen({
  diagnosis,
  certainty,
  side,
  disabled,
  onCertainty,
  onSide,
  onOther,
}: {
  diagnosis: NamedDiagnosis;
  certainty: Certainty;
  side: Side | null;
  disabled: boolean;
  onCertainty: (certainty: Certainty) => void;
  onSide: (side: Side | null) => void;
  onOther: () => void;
}) {
  const text = useClinicalText();
  const { list } = diagnosis;
  return (
    <div
      data-testid="diagnosis-chosen"
      className="flex flex-col gap-4 rounded-control border border-border-default bg-bg-surface-raised p-4"
    >
      <div className="flex flex-wrap items-start gap-3">
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <strong className="text-body leading-body">{nameOf(diagnosis)}</strong>
          {list === null ? (
            <span>
              <Badge tone="outline">{text('diagnosisFreeText')}</Badge>
            </span>
          ) : (
            <bdi dir="ltr" className="text-caption leading-body text-text-muted rtl:text-end">
              {list.code} · {list.nameEn}
            </bdi>
          )}
        </span>
        <Button variant="ghost" size="sm" disabled={disabled} onClick={onOther}>
          {text('diagnosisOtherOne')}
        </Button>
      </div>
      <div className="flex flex-wrap gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          <span className="text-data font-medium">{text('certainty')}</span>
          <SegmentedControl
            aria-label={text('certainty')}
            value={certainty}
            disabled={disabled}
            items={(['confirmed', 'provisional'] as const).map((value) => ({
              value,
              label: text(CERTAINTY_WORD[value]),
            }))}
            onValueChange={(value) => {
              onCertainty(value === 'provisional' ? 'provisional' : 'confirmed');
            }}
          />
        </div>
        {list?.lateral === true && (
          <div className="flex min-w-0 flex-col gap-2">
            <span className="text-data font-medium">{text('side')}</span>
            <SegmentedControl
              aria-label={text('side')}
              value={side ?? NO_SIDE}
              disabled={disabled}
              items={[
                ...SIDES.map((value) => ({ value, label: text(SIDE_WORD[value]) })),
                { value: NO_SIDE, label: text('sideNone') },
              ]}
              onValueChange={(value) => {
                onSide(SIDES.find((s) => s === value) ?? null);
              }}
            />
          </div>
        )}
      </div>
      {list?.lateral === false && (
        <span className="text-caption leading-body text-text-muted">
          {text('diagnosisNotLateral')}
        </span>
      )}
    </div>
  );
}
