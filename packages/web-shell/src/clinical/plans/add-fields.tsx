// Where a treatment that is added to a plan goes (slice B-02-03; design/screens/dental-plans/add): the tooth or
// the ends of a bridge, the surfaces of a filling, why a tooth is taken out, or an area of the mouth.
import {
  type Area,
  EXTRACTION_REASONS,
  type ExtractionReason,
  ITEM_RULES,
  isMilk,
  SURFACES,
} from '@shifa/dental-chart';
import { surfaceName } from '@shifa/mouth';
import { Checkbox, Input, Select } from '@shifa/ui';
import type { Alert } from '../alerts.tsx';
import { Bleeds } from '../teeth/dialogs.tsx';
import { areaWord, sayOf } from '../teeth/text.ts';
import { type Asks, areasOf, type Found, fitOf, type Typed, toothOf } from './add-place.ts';
import { PAIR } from './ask.tsx';
import type { Treatment } from './data.ts';
import type { PlanWords } from './place.ts';

interface Fields {
  treatment: Treatment;
  asks: Asks;
  typed: Typed;
  found: Found | null;
  tell: (patch: Partial<Typed>) => void;
  alerts: readonly Alert[];
  words: PlanWords;
  disabled: boolean;
}

function Ends({ treatment, asks, typed, found, tell, words, disabled }: Fields) {
  const { text, money } = words;
  const { price } = treatment;
  const isBridge = asks === 'bridge';
  const wrongAt = (where: 'tooth' | 'to') =>
    found?.kind === 'wrong' && found.at === where ? found.why : undefined;
  const units =
    found?.kind === 'new' ? found.teeth : found?.kind === 'planned' ? found.record.teeth : [];
  const field = { inputMode: 'numeric' as const, dir: 'ltr' as const, maxLength: 2, disabled };
  return (
    <div className={PAIR}>
      <Input
        {...field}
        label={text(isBridge ? 'toothFrom' : 'toothNumber')}
        value={typed.tooth}
        error={wrongAt('tooth')}
        hint={text(found?.kind === 'planned' ? 'toothPlanned' : 'toothHint')}
        onValueChange={(tooth) => {
          tell({ tooth });
        }}
      />
      {isBridge && (
        <Input
          {...field}
          label={text('toothTo')}
          value={typed.to}
          error={wrongAt('to')}
          hint={
            units.length > 1 && price
              ? `${text('unitsTimes', { count: units.length, price: money(price) })} = ${money({
                  currency: price.currency,
                  minor: String(BigInt(price.minor) * BigInt(units.length)),
                })}`
              : text('toothToHint')
          }
          onValueChange={(to) => {
            tell({ to });
          }}
        />
      )}
    </div>
  );
}

export function PlaceFields(fields: Fields) {
  const { treatment, asks, typed, found, tell, alerts, words, disabled } = fields;
  const { text, teeth: say } = words;
  const tooth = toothOf(typed.tooth);
  const fit = fitOf(treatment);
  // What is planned there already goes into the plan as it is.
  const isNew = found?.kind !== 'planned';
  const isWrong = found?.kind === 'wrong' && found.at === 'tooth';
  if (asks === 'area')
    return (
      <Select
        label={text('areaOf')}
        items={areasOf(treatment.dental.per).map((a) => ({ value: a, label: areaWord(say, a) }))}
        value={typed.area}
        disabled={disabled}
        onValueChange={(next) => {
          tell({ area: next as Area | null });
        }}
      />
    );
  return (
    <>
      <Ends {...fields} />
      {fit !== null &&
        ITEM_RULES[fit.item].on === 'surfaces' &&
        tooth !== null &&
        isNew &&
        !isWrong && (
          <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
            <legend className="p-0 text-body leading-heading font-medium">
              {text('surfaces')}
            </legend>
            <p className="m-0 text-caption leading-body text-text-muted">{text('surfacesHint')}</p>
            <div className="flex flex-wrap gap-x-5">
              {SURFACES.map((s) => (
                <Checkbox
                  key={s}
                  checked={typed.surfaces.includes(s)}
                  disabled={disabled}
                  onCheckedChange={(on) => {
                    tell({
                      surfaces: SURFACES.filter((o) => (o === s ? on : typed.surfaces.includes(o))),
                    });
                  }}
                >
                  {surfaceName(sayOf(say), tooth, s)}
                </Checkbox>
              ))}
            </div>
          </fieldset>
        )}
      {fit?.item === 'extracted' && isNew && (
        <>
          <Bleeds alerts={alerts} text={say} />
          <Select
            label={say('reason')}
            required
            items={EXTRACTION_REASONS.filter(
              (r) => r !== 'milk_tooth_due' || (tooth !== null && isMilk(tooth)),
            ).map((r) => ({ value: r, label: say(`reason_${r}`) }))}
            value={typed.reason}
            disabled={disabled}
            onValueChange={(next) => {
              tell({ reason: next as ExtractionReason | null });
            }}
          />
        </>
      )}
    </>
  );
}
