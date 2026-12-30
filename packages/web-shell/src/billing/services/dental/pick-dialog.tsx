// «اختر من قائمة شفاء» (slice B-02-03; design/screens/dental-plans/list-pick; spec B-02a criterion 2): the
// ready treatments the clinic does not have yet, found by name or group, each taken with a price or
// without one, all or none.
import { DENTAL_SERVICE_RULES, foldArabic } from '@shifa/contracts';
import {
  Button,
  Callout,
  Checkbox,
  cn,
  EmptyState,
  Input,
  Skeleton,
  SkeletonGroup,
} from '@shifa/ui';
import { useState } from 'react';
import { Ask, ROW, ROWS } from '../../../clinical/plans/ask.tsx';
import { perWord, usePlansText } from '../../../clinical/plans/words.ts';
import { useWrite } from '../../../patient-app/use-write.ts';
import { useShell } from '../../../providers.tsx';
import { type ReadyTreatment, useReadyTreatments } from '../../setup-data.ts';
import { useBillingText } from '../../text.ts';
import { toMinor } from '../draft.ts';
import { PriceField, type TypedPrice } from './price-field.tsx';

const { picksMax: MAX } = DENTAL_SERVICE_RULES;
const isBare = ({ price }: TypedPrice) => price.trim() === '';

export function PickDialog({
  tenantId,
  onPicked,
  onClose,
}: {
  tenantId: string;
  onPicked: (count: number) => void;
  onClose: () => void;
}) {
  const text = usePlansText();
  const { shell } = useShell();
  const ready = useReadyTreatments(tenantId);
  const { busy, send } = useWrite();
  const [picked, setPicked] = useState<Readonly<Record<string, TypedPrice>>>({});
  const [problem, setProblem] = useState<string | null>(null);
  const all = (ready.data ?? []).filter((t) => !t.taken);
  const chosen = all.flatMap((t) => {
    const at = picked[t.key];
    return at === undefined ? [] : [{ ...t, ...at }];
  });
  const bare = chosen.filter(isBare).length;
  const wrong = chosen.some((t) => !isBare(t) && toMinor(t.price, t.currency) === null);
  const add = async () => {
    const picks = chosen.map((t) => ({
      readyKey: t.key,
      price: isBare(t) ? null : toMinor(t.price, t.currency),
      currency: t.currency,
    }));
    const result = await send('pick', picks, (commandId) =>
      shell.api.POST('/billing/services/dental', { body: { commandId, picks } }),
    );
    if (result.kind === 'ok') onPicked(picks.length);
    else if (result.kind === 'noAnswer')
      setProblem(`${text('notSavedTitle')}. ${text('notSavedText')}`);
    else {
      const { readyKey } = result.error as { readyKey?: string };
      const taken = all.find((t) => t.key === readyKey);
      setProblem(
        result.code === 'name_taken' && taken !== undefined
          ? text('pickTaken', { name: taken.name })
          : text('refusedOther'),
      );
    }
  };
  return (
    <Ask
      title={text('pickReady')}
      about={text('pickText')}
      wide
      ok={text('addToList', { count: chosen.length })}
      off={chosen.length === 0 || wrong || chosen.length > MAX}
      busy={busy !== null}
      onOk={() => void add()}
      onClose={onClose}
      text={text}
    >
      {ready.isPending ? (
        <SkeletonGroup label={text('loadingDental')}>
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </SkeletonGroup>
      ) : ready.isError ? (
        <Callout
          tone="danger"
          title={text('dentalFailed')}
          action={
            <Button size="sm" onClick={() => void ready.refetch()}>
              {text('retry')}
            </Button>
          }
        >
          {text('dentalFailedText')}
        </Callout>
      ) : all.length === 0 ? (
        <EmptyState icon="check" title={text('allTakenTitle')} description={text('allTakenText')} />
      ) : (
        <Found
          all={all}
          picked={picked}
          disabled={busy !== null}
          onPut={(key, next) => {
            setProblem(null);
            setPicked((old) => {
              const rest = Object.entries(old).filter(([k]) => k !== key);
              return Object.fromEntries(next ? [...rest, [key, next]] : rest);
            });
          }}
        />
      )}
      {bare > 0 && <Callout tone="warning">{text('pickUnpriced', { count: bare })}</Callout>}
      {chosen.length > MAX && <Callout tone="warning">{text('pickMax', { max: MAX })}</Callout>}
      {problem !== null && <Callout tone="danger">{problem}</Callout>}
    </Ask>
  );
}

function Found({
  all,
  picked,
  disabled,
  onPut,
}: {
  all: readonly ReadyTreatment[];
  picked: Readonly<Record<string, TypedPrice>>;
  disabled: boolean;
  onPut: (key: string, next: TypedPrice | null) => void;
}) {
  const text = usePlansText();
  const billing = useBillingText();
  const [words, setWords] = useState('');
  const asked = foldArabic(words.trim());
  const found = all.filter((t) =>
    foldArabic(`${t.name} ${text(`group_${t.group}`)}`).includes(asked),
  );
  return (
    <>
      <Input
        label={text('searchTitle')}
        startIcon="magnifying-glass"
        placeholder={text('searchReady')}
        value={words}
        onValueChange={setWords}
      />
      {found.length === 0 && (
        <EmptyState
          icon="magnifying-glass"
          title={text('noReadyTitle')}
          description={text('noReadyText')}
        />
      )}
      <ul className={ROWS}>
        {found.map((t) => {
          const at = picked[t.key];
          return (
            <li key={t.key} className={cn(ROW, 'justify-between')}>
              <Checkbox
                checked={at !== undefined}
                disabled={disabled}
                description={text('readyAbout', {
                  group: text(`group_${t.group}`),
                  per: perWord(text, t.dental.per),
                  minutes: t.dental.minutes,
                })}
                onCheckedChange={(on) => {
                  onPut(t.key, on ? { price: '', currency: 'USD' } : null);
                }}
              >
                {t.name}
              </Checkbox>
              {at !== undefined && (
                <PriceField
                  name={t.name}
                  value={at}
                  disabled={disabled}
                  onChange={(next) => {
                    onPut(t.key, next);
                  }}
                  text={text}
                  billing={billing}
                />
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
