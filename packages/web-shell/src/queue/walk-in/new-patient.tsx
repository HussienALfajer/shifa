// The walk-in's quick registration (slice A-05-14; `A05WalkIn` `quick` and `dup`): the short A-03
// form (father's name optional) kept as a draft and sent with the walk-in itself (`newPatient`,
// one transaction). Once the names and the phone are typed, A-03's duplicate check runs; each
// similar chart is offered first («اختيار هذا الملف»), and a new chart waits until it is chosen
// or set aside («ليس أيًّا منها»), whose ids the walk-in then acknowledges. The check takes the age
// too (the full-name rule needs the birth year), and what the server would refuse is said at its
// field and never sent or queued (audit PAT-02, PAT-04; patients/quick.ts).
import { Button, Callout, Checkbox, Input, NumberInput, Radio, RadioGroup } from '@shifa/ui';
import { useEffect, useRef, useState } from 'react';
import type { BookPatient } from '../../appointments/book/book-appointment.tsx';
import { useAppointmentText } from '../../appointments/text.ts';
import {
  type QuickErrors,
  type QuickFields,
  quickAge,
  quickErrors,
  quickMissing,
  quickPatient,
} from '../../patients/quick.ts';
import { usePatientText } from '../../patients/text.ts';
import { useQueueText } from '../text.ts';
import { type Candidate, type NewPatient, useWalkInWrites } from './data.ts';

export interface QuickDraft extends QuickFields {
  id: string;
  candidates: Candidate[];
  /** «ليس أيًّا منها»: the similar charts are set aside. */
  ack: boolean;
}

export const emptyDraft = (): QuickDraft => ({
  id: crypto.randomUUID(),
  given: '',
  father: '',
  family: '',
  phone: '',
  sex: null,
  age: null,
  candidates: [],
  ack: false,
});

const PAUSE_MS = 300;

const shown = (candidates: Candidate[]) =>
  candidates.flatMap((c) => (c.visible && c.card !== null ? [c.card] : []));

/** What blocks the save (its text), or null when the draft can be sent. */
export function draftProblem(
  draft: QuickDraft,
): 'walkInNeedNew' | 'walkInNeedFix' | 'walkInNeedSimilar' | null {
  if (quickMissing(draft)) return 'walkInNeedNew';
  if (Object.keys(quickErrors(draft)).length > 0) return 'walkInNeedFix';
  return shown(draft.candidates).length > 0 && !draft.ack ? 'walkInNeedSimilar' : null;
}

export const newPatientOf = (draft: QuickDraft): NewPatient =>
  quickPatient(draft.id, draft, draft.ack ? shown(draft.candidates).map((c) => c.id) : []);

export function QuickWalkInPatient({
  draft,
  onChange,
  onChoose,
}: {
  draft: QuickDraft;
  onChange: (patch: Partial<QuickDraft>) => void;
  onChoose: (patient: BookPatient) => void;
}) {
  const text = useAppointmentText();
  const queueText = useQueueText();
  const patientText = usePatientText();
  const writes = useWalkInWrites();
  const asked = useRef(0);
  const { given, father, family, phone, age } = draft;
  // A field's error shows once it is left, or once the form is complete and only errors block it.
  const [left, setLeft] = useState<ReadonlySet<keyof QuickErrors>>(new Set());
  const errors = quickErrors(draft);
  const complete = !quickMissing(draft);
  const errorOf = (name: keyof QuickErrors) => {
    const key = errors[name];
    return key && (complete || left.has(name)) ? patientText(key) : undefined;
  };
  const leave = (name: keyof QuickErrors) => () => {
    setLeft((names) => new Set([...names, name]));
  };
  const change = useRef(onChange);
  change.current = onChange;
  const check = useRef(writes.duplicates);
  check.current = writes.duplicates;

  useEffect(() => {
    const ticket = ++asked.current;
    if (!given.trim() || !family.trim() || !phone.trim()) return undefined;
    const timer = setTimeout(() => {
      void check
        .current({
          givenName: given.trim(),
          ...(father.trim() ? { fatherName: father.trim() } : {}),
          familyName: family.trim(),
          contactPhone: phone.trim(),
          ...(age === null ? {} : { age: quickAge(age) }),
        })
        .then((candidates) => {
          if (ticket === asked.current) change.current({ candidates, ack: false });
        });
    }, PAUSE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [given, father, family, phone, age]);

  const similar = shown(draft.candidates);
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <Input
        label={text('givenName')}
        required
        value={draft.given}
        error={errorOf('given')}
        onBlur={leave('given')}
        onValueChange={(v) => {
          onChange({ given: v });
        }}
      />
      <Input
        label={text('familyName')}
        required
        value={draft.family}
        error={errorOf('family')}
        onBlur={leave('family')}
        onValueChange={(v) => {
          onChange({ family: v });
        }}
      />
      <Input
        label={text('contactPhone')}
        type="tel"
        dir="ltr"
        required
        value={draft.phone}
        error={errorOf('phone')}
        onBlur={leave('phone')}
        onValueChange={(v) => {
          onChange({ phone: v });
        }}
      />
      <NumberInput
        label={text('ageYears')}
        unit={text('yearUnit')}
        min={0}
        max={120}
        required
        value={draft.age}
        error={errorOf('age')}
        onValueChange={(v) => {
          onChange({ age: v });
        }}
      />
      <RadioGroup
        label={text('sex')}
        orientation="horizontal"
        required
        value={draft.sex}
        onValueChange={(v) => {
          onChange({ sex: v === 'male' ? 'male' : 'female' });
        }}
      >
        <Radio value="female">{text('female')}</Radio>
        <Radio value="male">{text('male')}</Radio>
      </RadioGroup>
      <Input
        label={text('fatherName')}
        hint={text('optional')}
        value={draft.father}
        error={errorOf('father')}
        onBlur={leave('father')}
        onValueChange={(v) => {
          onChange({ father: v });
        }}
      />
      {similar.length > 0 && (
        <div className="flex flex-col gap-3 sm:col-span-2">
          {similar.map((card) => (
            <Callout
              key={card.id}
              tone="warning"
              title={queueText('walkInSimilar', { name: card.displayName })}
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    onChoose({
                      id: card.id,
                      displayName: card.displayName,
                      fileNumber: card.fileNumber,
                    });
                  }}
                >
                  {queueText('walkInChooseSimilar')}
                </Button>
              }
            >
              {queueText('walkInSimilarBody', { number: card.fileNumber })}
            </Callout>
          ))}
          <Checkbox
            checked={draft.ack}
            onCheckedChange={(ack) => {
              onChange({ ack });
            }}
          >
            {queueText('walkInAckSimilar')}
          </Checkbox>
        </div>
      )}
    </div>
  );
}
