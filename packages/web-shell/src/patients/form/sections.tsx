// The registration form's sections (slice A-03-09; `A03Register`): الاسم (parts and the name as
// shown), التواصل (the phone, the family on it and the relation asked only with a holder,
// criterion 29; the second phone), الجنس والعمر (date of birth, or an age in years or months saved
// as an estimated date), في العيادة (previous number, treating doctors with inactive ones kept).
import {
  Callout,
  DatePicker,
  Icon,
  type IconName,
  Input,
  MultiCombobox,
  NumberInput,
  Radio,
  RadioGroup,
  RecordList,
  SegmentedControl,
  Select,
} from '@shifa/ui';
import type { ReactNode } from 'react';
import type { PatientFamily, TreatingDoctor } from '../data.ts';
import { damascusDay } from '../format.ts';
import { ageText, type PatientText, RELATION_WORD, usePatientText } from '../text.ts';
import { type Draft, displayName, NAME_MAX, type Problems } from './draft.ts';

export type Change = (next: Partial<Draft>) => void;

export interface SectionProps {
  draft: Draft;
  change: Change;
  problems: Problems;
}

export function Section({
  icon,
  title,
  aside,
  children,
}: {
  icon: IconName;
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3 border-b border-border-default pb-5 last:border-b-0">
      <div className="flex items-center gap-2 text-text-muted">
        <Icon name={icon} />
        <h3 className="m-0 text-heading-sm leading-heading font-semibold text-text-default">
          {title}
        </h3>
        <span className="flex-1" />
        {aside}
      </div>
      {children}
    </section>
  );
}

/** Two fields side by side where the panel allows (the wide drawer), one under the other else. */
export const PAIR = 'grid grid-cols-1 gap-3 sm:grid-cols-2';

const err = (text: PatientText, key: string | undefined) =>
  key === undefined ? undefined : text(key as Parameters<PatientText>[0]);

export function NameSection({ draft, change, problems }: SectionProps) {
  const text = usePatientText();
  const shown = displayName(draft);
  return (
    <Section icon="user" title={text('secName')}>
      <div className={PAIR}>
        <Input
          label={text('given')}
          required
          maxLength={NAME_MAX}
          value={draft.given}
          onValueChange={(given) => {
            change({ given });
          }}
          error={err(text, problems.given)}
        />
        <Input
          label={text('father')}
          maxLength={NAME_MAX}
          value={draft.father}
          onValueChange={(father) => {
            change({ father });
          }}
          error={err(text, problems.father)}
        />
        <Input
          label={text('family')}
          maxLength={NAME_MAX}
          value={draft.family}
          onValueChange={(family) => {
            change({ family });
          }}
          error={err(text, problems.family)}
        />
        <Input
          label={text('mother')}
          maxLength={NAME_MAX}
          value={draft.mother}
          onValueChange={(mother) => {
            change({ mother });
          }}
          error={err(text, problems.mother)}
        />
      </div>
      {shown !== '' && (
        <Input label={text('shownAs')} readOnly value={shown} hint={text('shownAsHint')} />
      )}
    </Section>
  );
}

const RELATIONS = Object.keys(RELATION_WORD) as (keyof typeof RELATION_WORD)[];

export function ContactSection({
  draft,
  change,
  problems,
  family,
  editing,
  onOpenChart,
}: SectionProps & {
  family: PatientFamily | null;
  editing: boolean;
  onOpenChart: (id: string) => void;
}) {
  const text = usePatientText();
  const members =
    family === null ? [] : [...(family.holder ? [family.holder] : []), ...family.members];
  return (
    <Section icon="phone" title={text('secContact')}>
      <Input
        type="tel"
        label={text('phone')}
        required
        dir="ltr"
        value={draft.phone}
        onValueChange={(phone) => {
          change({ phone });
        }}
        hint={text('phoneHint')}
        error={err(text, problems.phone)}
      />
      {family !== null && members.length > 0 && (
        <div role="region" aria-label={text('familyOnPhone')} className="flex flex-col gap-3">
          <Callout tone="info" icon="users" title={text('familyTitle', { count: members.length })}>
            {family.holder
              ? text('familyHolderText', { name: family.holder.displayName })
              : text('familyNoHolderText')}
          </Callout>
          <RecordList
            aria-label={text('familyOnPhone')}
            layout="stack"
            size="sm"
            items={members.map((m) => ({
              id: m.id,
              title: m.displayName,
              details: [
                ...(m.relation ? [{ text: text(RELATION_WORD[m.relation]) }] : []),
                { text: text('fileNumberShort', { number: m.fileNumber }) },
                { text: ageText(text, m.birthDate, m.birthDateEstimated) },
              ],
              href: `/patients/${m.id}`,
            }))}
            onOpen={(id, event) => {
              event.preventDefault();
              onOpenChart(id);
            }}
          />
          {family.holder !== null && (
            <Select
              label={text('relation')}
              placeholder={text('relationPick')}
              items={RELATIONS.filter((r) => r !== 'holder').map((r) => ({
                value: r,
                label: text(RELATION_WORD[r]),
              }))}
              value={draft.relation === 'holder' ? null : draft.relation}
              onValueChange={(value) => {
                change({ relation: value as Draft['relation'] });
              }}
              error={err(text, problems.relation)}
            />
          )}
        </div>
      )}
      {family !== null && members.length === 0 && !editing && (
        <Callout tone="info" icon="phone">
          {text('newPhoneText')}
        </Callout>
      )}
      {editing && <Callout tone="info">{text('phoneMovesText')}</Callout>}
      <Input
        type="tel"
        label={text('phone2')}
        dir="ltr"
        value={draft.phone2}
        onValueChange={(phone2) => {
          change({ phone2 });
        }}
        error={err(text, problems.phone2)}
      />
    </Section>
  );
}

export function BirthSection({ draft, change, problems }: SectionProps) {
  const text = usePatientText();
  const today = damascusDay();
  const months = draft.ageUnit === 'months';
  return (
    <Section icon="calendar" title={text('secSexAge')}>
      <RadioGroup
        label={text('sex')}
        required
        orientation="horizontal"
        value={draft.sex}
        onValueChange={(sex) => {
          change({ sex: sex as Draft['sex'] });
        }}
        error={err(text, problems.sex)}
      >
        <Radio value="male">{text('sexMale')}</Radio>
        <Radio value="female">{text('sexFemale')}</Radio>
      </RadioGroup>
      <SegmentedControl
        aria-label={text('birthOrAge')}
        items={[
          { value: 'date', label: text('byDate'), icon: 'calendar' },
          { value: 'age', label: text('byAge') },
        ]}
        value={draft.ageMode}
        onValueChange={(ageMode) => {
          change({ ageMode: ageMode as Draft['ageMode'] });
        }}
      />
      {draft.ageMode === 'date' ? (
        <DatePicker
          label={text('birthDate')}
          value={draft.birthDate}
          max={today}
          onValueChange={(birthDate) => {
            change({ birthDate });
          }}
          hint={
            draft.birthDate === null
              ? text('birthDateHint')
              : text('ageIs', { age: ageText(text, draft.birthDate, false) })
          }
          error={err(text, problems.birth)}
        />
      ) : (
        <>
          <div className="grid grid-cols-3 gap-3">
            <NumberInput
              className="col-span-2"
              label={text('age')}
              value={draft.age}
              min={0}
              max={months ? 23 : 130}
              onValueChange={(age) => {
                change({ age });
              }}
              error={err(text, problems.birth)}
            />
            <Select
              label={text('ageIn')}
              items={[
                { value: 'years', label: text('unitYears') },
                { value: 'months', label: text('unitMonths') },
              ]}
              value={draft.ageUnit}
              onValueChange={(unit) => {
                change({ ageUnit: unit === 'months' ? 'months' : 'years' });
              }}
            />
          </div>
          <p className="m-0 text-caption leading-body text-text-muted">
            {text(months ? 'ageNoteMonths' : 'ageNoteYears')}
          </p>
        </>
      )}
    </Section>
  );
}

export function ClinicSection({
  draft,
  change,
  problems,
  doctors,
  doctorsFailed,
}: SectionProps & { doctors: readonly TreatingDoctor[] | undefined; doctorsFailed: boolean }) {
  const text = usePatientText();
  const list = doctors ?? [];
  const held = new Set(draft.doctors);
  const inactiveHeld = list.filter((d) => !d.active && held.has(d.memberId));
  return (
    <Section icon="stethoscope" title={text('secClinic')}>
      <Input
        label={text('previous')}
        dir="ltr"
        maxLength={40}
        value={draft.previous}
        onValueChange={(previous) => {
          change({ previous });
        }}
        hint={text('previousHint')}
        error={err(text, problems.previous)}
      />
      <MultiCombobox
        label={text('doctors')}
        items={list
          .filter((d) => d.active || held.has(d.memberId))
          .map((d) => ({
            value: d.memberId,
            label: d.active ? d.name : text('inactiveName', { name: d.name }),
            ...(d.active ? {} : { disabled: true }),
          }))}
        value={draft.doctors}
        onValueChange={(next) => {
          // An inactive doctor already on the chart stays; none is added (criterion 10).
          const kept = inactiveHeld.map((d) => d.memberId).filter((id) => !next.includes(id));
          change({ doctors: [...next, ...kept] });
        }}
        emptyMessage={text('doctorsEmpty')}
        placeholder={text('doctorsSearch')}
        hint={
          doctorsFailed
            ? text('doctorsFailed')
            : inactiveHeld.length > 0
              ? text('doctorsInactiveHint', { name: inactiveHeld.map((d) => d.name).join('، ') })
              : text('doctorsHint')
        }
        error={err(text, problems.doctors)}
      />
    </Section>
  );
}
