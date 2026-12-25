'use client';
// Step 2 (slice A-11a-05, drawing `A11Book`: `who`, `family`, `newMember`, `whoErr`): for whom, and who
// books. The people of an account that is open here come by name; no reason for the visit is asked.
import type { PersonRelation } from '@shifa/contracts';
import { Button, Input, NumberInput, Radio, RadioGroup, Select } from '@shifa/ui/booking';
import { useState } from 'react';
import { Card, H2 } from '../ui/bits.tsx';
import { CAPTION, Choice, StepActs, Title } from './look.tsx';
import { TroubleNote } from './trouble.tsx';
import type { Booking } from './use-booking.ts';
import { text } from './when.ts';
import {
  asksBooker,
  errorsOf,
  formOf,
  holderOf,
  nameOf,
  personLine,
  savedOf,
  type Typed,
  type Who,
  type WhoErrors,
  type WhoField,
} from './who.ts';

const FORM = 'grid grid-cols-1 gap-4 sm:grid-cols-2';

export function StepWho({ booking }: { booking: Booking }) {
  const { draft, persons, update, go, whoChosen } = booking;
  const [asked, setAsked] = useState(false);
  if (draft === null) return null;
  const { who } = draft;
  const errors = asked ? errorsOf(who, persons) : {};
  const form = formOf(who, persons);
  const saved = savedOf(who, persons);
  const change = (next: Partial<Who>) => {
    update({ who: { ...who, ...next }, whoDone: false });
  };
  const choose = (choice: string) => {
    setAsked(false);
    change({ choice });
  };
  const known = persons.length > 0;
  return (
    <>
      <Title>{text('whoTitle')}</Title>
      <Card>
        <div className="flex flex-col gap-3">
          {persons.map((p) => (
            <Choice
              key={p.id}
              chosen={p.id === saved?.id}
              title={nameOf(p.name)}
              note={personLine(p)}
              onChoose={() => {
                choose(p.id);
              }}
            />
          ))}
          {!holderOf(persons) && (
            <Choice
              chosen={form === 'me'}
              title={text('forMe')}
              onChoose={() => {
                choose('me');
              }}
            />
          )}
          <Choice
            chosen={form === 'other'}
            title={text(known ? 'anotherPerson' : 'forFamily')}
            note={text(known ? 'anotherPersonHint' : 'forFamilyHint')}
            onChoose={() => {
              choose('other');
            }}
          />
        </div>
      </Card>
      {form !== null && (
        <PersonForm
          key={form}
          title={text(form === 'me' ? 'yourDetails' : 'patientDetails')}
          own={form === 'me'}
          typed={who[form]}
          errors={errors}
          onChange={(typed) => {
            change({ [form]: { ...who[form], ...typed } });
          }}
        />
      )}
      {asksBooker(who, persons) && (
        <Card>
          <div className="flex flex-col gap-1">
            <h2 className={H2}>{text('andYou')}</h2>
            <span className={CAPTION}>{text('andYouNote')}</span>
          </div>
          <div className={FORM}>
            <Input
              label={text('yourGiven')}
              value={who.booker.given}
              error={said(errors, 'bookerGiven')}
              autoComplete="given-name"
              maxLength={40}
              onValueChange={(given) => {
                change({ booker: { ...who.booker, given } });
              }}
            />
            <Input
              label={text('yourFamily')}
              value={who.booker.family}
              error={said(errors, 'bookerFamily')}
              autoComplete="family-name"
              maxLength={40}
              onValueChange={(family) => {
                change({ booker: { ...who.booker, family } });
              }}
            />
          </div>
        </Card>
      )}
      <p className={CAPTION}>{text('noReason')}</p>
      <TroubleNote booking={booking} />
      <StepActs
        onBack={() => {
          go('time');
        }}
      >
        <Button
          variant="primary"
          size="lg"
          disabled={saved === undefined && form === null}
          onClick={() => {
            if (Object.keys(errorsOf(who, persons)).length > 0) {
              setAsked(true);
              focusFirstError();
            } else whoChosen();
          }}
        >
          {text('next')}
        </Button>
      </StepActs>
    </>
  );
}

const said = (errors: WhoErrors, field: WhoField): string | undefined => {
  const key = errors[field];
  return key === undefined ? undefined : text(key);
};

/** After the errors are drawn, the first field with one takes the focus. */
function focusFirstError() {
  setTimeout(() => {
    document.querySelector<HTMLElement>('main [aria-invalid="true"]')?.focus();
  });
}

const RELATIONS = [
  ['child', 'relChild'],
  ['parent', 'relParent'],
  ['spouse', 'relSpouse'],
  ['sibling', 'relSibling'],
  ['other', 'relOther'],
] as const;

function PersonForm({
  title,
  own,
  typed,
  errors,
  onChange,
}: {
  title: string;
  own: boolean;
  typed: Typed;
  errors: WhoErrors;
  onChange: (typed: Partial<Typed>) => void;
}) {
  // The browser fills in the holder's own name only for the holder.
  const fill = (name: string) => (own ? { autoComplete: name } : { autoComplete: 'off' });
  return (
    <Card>
      <h2 className={H2}>{title}</h2>
      <div className={FORM}>
        <Input
          label={text('given')}
          value={typed.given}
          error={said(errors, 'given')}
          maxLength={40}
          {...fill('given-name')}
          onValueChange={(given) => {
            onChange({ given });
          }}
        />
        <Input
          label={text('father')}
          value={typed.father}
          error={said(errors, 'father')}
          maxLength={40}
          autoComplete="off"
          onValueChange={(father) => {
            onChange({ father });
          }}
        />
        <Input
          label={text('family')}
          value={typed.family}
          error={said(errors, 'family')}
          maxLength={40}
          {...fill('family-name')}
          onValueChange={(family) => {
            onChange({ family });
          }}
        />
        <RadioGroup
          label={text('sex')}
          orientation="horizontal"
          value={typed.sex}
          error={said(errors, 'sex')}
          onValueChange={(sex) => {
            onChange({ sex: sex === 'female' ? 'female' : 'male' });
          }}
        >
          <Radio value="female">{text('female')}</Radio>
          <Radio value="male">{text('male')}</Radio>
        </RadioGroup>
        <NumberInput
          label={text('age')}
          value={typed.age}
          min={0}
          max={120}
          unit={text('yearUnit')}
          hint={text('ageHint')}
          error={said(errors, 'age')}
          onValueChange={(age) => {
            onChange({ age });
          }}
        />
        {!own && (
          <Select
            label={text('relation')}
            items={RELATIONS.map(([value, key]) => ({ value, label: text(key) }))}
            placeholder={text('choose')}
            value={typed.relation}
            error={said(errors, 'relation')}
            onValueChange={(relation) => {
              onChange({ relation: relation as PersonRelation | null });
            }}
          />
        )}
      </div>
    </Card>
  );
}
