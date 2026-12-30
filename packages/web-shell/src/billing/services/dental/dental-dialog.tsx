// One dental treatment (slice B-02-03; design/screens/dental-plans/list; spec B-02a criteria 1–3): its price, of
// the clinic or of one branch, whether the clinic does it now, and what it is on the teeth. A new one of
// the clinic's own is a service first, then its details: the price list takes them only of a service it has.
import type { Currency } from '@shifa/money';
import { Button, Callout, DecimalField, Input, Select, Switch } from '@shifa/ui';
import { useState } from 'react';
import { useUnsaved } from '../../../branch-change/unsaved.ts';
import { Ask, PAIR } from '../../../clinical/plans/ask.tsx';
import { usePlansText } from '../../../clinical/plans/words.ts';
import { useShell } from '../../../providers.tsx';
import { sendBilling } from '../../errors.ts';
import { type Service, sentBefore } from '../../setup-data.ts';
import { useBillingText } from '../../text.ts';
import { checked, createBody, type ServiceDraft, updateBody } from '../draft.ts';
import {
  type DentalInput,
  type DentalProblem,
  dentalBody,
  dentalProblems,
  newTreatment,
  treatmentOf,
} from './dental-draft.ts';
import { DentalFields } from './dental-fields.tsx';
import { currencyItems } from './price-field.tsx';

/** The price is of every branch, until one is picked. */
const ALL = 'all';
type Problem = 'name' | 'nameTaken' | 'price' | 'branchPrice' | DentalProblem;
type Notice = 'stale' | 'lost' | 'half' | 'refused' | null;

export function DentalDialog({
  read,
  branches,
  onSaved,
  onReload,
  onClose,
}: {
  /** Null: a new one of the clinic's own. */
  read: Service | null;
  branches: readonly { id: string; name: string }[];
  onSaved: () => void;
  onReload: () => void;
  onClose: () => void;
}) {
  const text = usePlansText();
  const billing = useBillingText();
  const { shell } = useShell();
  const [first] = useState(() => (read === null ? newTreatment('USD') : treatmentOf(read)));
  const [draft, setDraft] = useState(first);
  const [at, setAt] = useState(ALL);
  /** The patient reads its name until something plainer is typed. */
  const [isPlainTyped, setPlainTyped] = useState(read !== null);
  const [problems, setProblems] = useState<readonly Problem[]>([]);
  const [notice, setNotice] = useState<Notice>(null);
  const [busy, setBusy] = useState(false);
  /** A new one whose details did not arrive: it is in the list, so only they are sent again. */
  const [made, setMade] = useState<Service | null>(null);
  /** What was sent and got no answer: the clinic may have it, without its dental details. */
  const [unanswered, setUnanswered] = useState<ReturnType<typeof createBody> | null>(null);
  useUnsaved({ unsaved: () => JSON.stringify(draft) !== JSON.stringify(first) });
  const { service } = draft;
  const plain = isPlainTyped ? draft.dental.plain : service.name;
  const dental: DentalInput = { ...draft.dental, plain };

  const change = (part: Partial<ServiceDraft>) => {
    setProblems([]);
    setDraft((d) => ({ ...d, service: { ...d.service, ...part } }));
  };
  const isOfBranch = at !== ALL;
  const price = isOfBranch ? (service.branchPrice[at] ?? '') : service.price;
  const setPrice = (next: string) => {
    if (!isOfBranch) change({ price: next });
    else
      change({
        branchOn: { ...service.branchOn, [at]: next.trim() !== '' },
        branchPrice: { ...service.branchPrice, [at]: next },
      });
  };

  const save = async () => {
    // Of a new one the price is asked too: the price list takes no other service without it.
    const was = made ?? read;
    // Without a price there is no currency to change yet.
    const asked =
      was?.price === null && service.price.trim() === ''
        ? { ...service, currency: was.currency }
        : service;
    const ok = checked(asked, was);
    const wrong: Problem[] = dentalProblems(dental);
    if (ok instanceof Map) {
      if (ok.has('name')) wrong.push('name');
      if (ok.has('price')) wrong.push('price');
      if (ok.has('branchPrices')) wrong.push('branchPrice');
    }
    setProblems(wrong);
    if (wrong.length > 0 || ok instanceof Map) return;
    setBusy(true);
    setNotice(null);
    let of = was;
    if (of === null) {
      const body = createBody(asked, ok);
      const created = await sendBilling(() => shell.api.POST('/billing/services', { body }));
      const isTaken =
        !created.ok && created.failure.kind !== 'offline' && created.failure.code === 'name_taken';
      const mine = isTaken && unanswered ? await sentBefore(shell.api, unanswered) : undefined;
      if (mine === null) {
        setBusy(false);
        setNotice('lost');
        return;
      }
      if (mine === undefined && !created.ok) {
        setBusy(false);
        const { failure } = created;
        if (failure.kind === 'offline') {
          setUnanswered(body);
          setNotice('lost');
        } else if (failure.code === 'name_taken') setProblems(['nameTaken']);
        else setNotice('refused');
        return;
      }
      of = created.ok ? created.data : (mine ?? null);
      if (of === null) return;
      setMade(of);
    }
    const id = of.id;
    const body = { ...updateBody(asked, of, ok), ...detailsOf(dental, of) };
    const saved =
      Object.keys(body).length === 1
        ? null
        : await sendBilling(() =>
            shell.api.PUT('/billing/services/{id}', { params: { path: { id } }, body }),
          );
    setBusy(false);
    if (saved === null || saved.ok) {
      onSaved();
      return;
    }
    if (saved.failure.kind === 'offline') setNotice(read === null ? 'half' : 'lost');
    else setNotice(saved.failure.code === 'stale' ? 'stale' : 'refused');
  };

  const has = (p: Problem) => problems.includes(p);
  return (
    <Ask
      title={read?.name ?? text('newDentalTitle')}
      about={text(read === null ? 'newDentalText' : 'editText')}
      wide
      ok={text('save')}
      off={notice === 'stale'}
      busy={busy}
      onOk={() => void save()}
      onClose={onClose}
      text={text}
    >
      {read === null && (
        <Input
          label={text('treatmentName')}
          hint={text('treatmentNameHint')}
          required
          value={service.name}
          disabled={made !== null}
          error={
            has('name')
              ? text('treatmentNameNeeded')
              : has('nameTaken')
                ? text('treatmentNameTaken')
                : undefined
          }
          onValueChange={(name) => {
            change({ name });
          }}
        />
      )}
      <div className={PAIR}>
        <DecimalField
          label={text('price')}
          scale={2}
          value={price}
          hint={isOfBranch ? text('branchPriceHint') : undefined}
          error={
            has(isOfBranch ? 'branchPrice' : 'price')
              ? text('priceWrong', { example: '120' })
              : undefined
          }
          onValueChange={setPrice}
        />
        <Select
          label={text('currency')}
          items={currencyItems(billing)}
          value={service.currency}
          disabled={isOfBranch}
          hint={
            read !== null && read.price !== null && service.currency !== read.currency
              ? text('currencyClears')
              : undefined
          }
          onValueChange={(next) => {
            // Every price was in the other currency.
            if (next !== null && next !== service.currency)
              change({ currency: next as Currency, price: '', branchOn: {}, branchPrice: {} });
          }}
        />
        {branches.length > 1 && (
          <Select
            label={text('priceBranch')}
            items={[
              { value: ALL, label: text('allBranches') },
              ...branches.map((b) => ({ value: b.id, label: b.name })),
            ]}
            value={at}
            error={
              has('branchPrice') || (isOfBranch && has('price'))
                ? text('branchPriceFirst')
                : undefined
            }
            onValueChange={(next) => {
              setAt(next ?? ALL);
            }}
          />
        )}
        <Input
          label={text('nameEn')}
          dir="ltr"
          value={dental.nameEn ?? ''}
          hint={text('nameEnHint')}
          onValueChange={(nameEn) => {
            setDraft((d) => ({ ...d, dental: { ...d.dental, nameEn } }));
          }}
        />
      </div>
      <Switch
        checked={service.active}
        onCheckedChange={(active) => {
          change({ active });
        }}
      >
        {text('offeredNow')}
      </Switch>
      <DentalFields
        read={read?.dental ?? null}
        dental={dental}
        problems={problems}
        onChange={(next, typed) => {
          setProblems([]);
          if (typed) setPlainTyped(true);
          setDraft((d) => ({ ...d, dental: next }));
        }}
        text={text}
      />
      {notice === 'stale' && (
        <Callout
          tone="warning"
          title={text('servicesStaleTitle')}
          action={
            <Button size="sm" onClick={onReload}>
              {text('reload')}
            </Button>
          }
        >
          {text('servicesStaleText')}
        </Callout>
      )}
      {notice === 'lost' && (
        <Callout tone="danger" title={text('notSavedTitle')}>
          {text('notSavedText')}
        </Callout>
      )}
      {notice === 'half' && <Callout tone="warning">{text('savedHalf')}</Callout>}
      {notice === 'refused' && <Callout tone="danger">{text('saveRefused')}</Callout>}
    </Ask>
  );
}

function detailsOf(dental: DentalInput, of: Service) {
  const body = dentalBody(dental, of.dental);
  return body === null ? {} : { dental: body };
}
