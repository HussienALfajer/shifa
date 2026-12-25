// «المرضى» (slice A-03-09), as the owner approved `A03Search` on 2026-11-27: the page line from
// `GET /patients/count` (or «سجّل أول مريض» with no chart at all, criterion 22), one box (the
// term in the body only), the owner's «مع المؤرشفة», hints and «فتحتها مؤخرًا» under the empty box
// (improvement 2), results that say why they matched (improvement 1) and move with ↓ ↑ and Enter
// (criterion 26), every short, many, rate-limited, empty and error state, and «مريض جديد» from
// `permissions[]` (never in a support session) opening the wide registration drawer.

import { FORMAT_LOCALE } from '@shifa/i18n/runtime';
import {
  Badge,
  Button,
  Callout,
  Card,
  CardBody,
  EmptyState,
  Icon,
  Input,
  RecordList,
  Switch,
} from '@shifa/ui';
import { Link, useNavigate } from '@tanstack/react-router';
import { type KeyboardEvent, useRef, useState } from 'react';
import { AppFrame } from '../account/app-frame.tsx';
import { useSignedIn } from '../account/data.ts';
import { buttonLinkClass } from '../admin/button-link.tsx';
import { useBelowDesktop, useIsPhone } from '../auth/media.ts';
import { useClinicFacts } from '../clinic-facts.ts';
import { isSupport } from '../guard.ts';
import { useMessagingText } from '../messaging/text.ts';
import { ReadOnlyNote } from '../support/support-banner.tsx';
import { holds, usePatientCount, useRecent } from './data.ts';
import { type FormTarget, PatientFormHost, splitName } from './form/host.tsx';
import { recentItem, resultColumns, resultItem } from './search-rows.ts';
import { usePatientText } from './text.ts';
import { useSearch } from './use-search.ts';

const MAX_RESULTS = 20;
/** The contract's term length (`PatientSearchRequest.term`, 1–100). */
const TERM_MAX = 100;
const GROUPED = new Intl.NumberFormat(FORMAT_LOCALE);

export function PatientsPage() {
  const text = usePatientText();
  const session = useSignedIn();
  const tenantId = session?.tenantId ?? '';
  const navigate = useNavigate();
  const phone = useIsPhone();
  const tablet = useBelowDesktop() && !phone;
  const device = phone ? 'phone' : tablet ? 'tablet' : 'desktop';
  const support = isSupport(session);
  const canRegister = holds(session, 'patients.manage') && !support;
  // The way to «توثيق رقم المريض» (A-09-06) for whom no chart was opened yet.
  const verifies = holds(session, 'patients.phone.verify') && !support;
  const messaging = useMessagingText();
  const canArchived = holds(session, 'patients.archive');
  const facts = useClinicFacts(session);
  const count = usePatientCount(tenantId);
  const recent = useRecent(tenantId);
  const [term, setTerm] = useState('');
  const [archived, setArchived] = useState(false);
  const { state, now } = useSearch(term, archived);
  const [form, setForm] = useState<FormTarget | null>(null);
  const list = useRef<HTMLDivElement>(null);

  const total = count.data;
  // No chart at all (criterion 22); a doctor limited to their own charts keeps the box and the
  // «مرضاي فقط» notice even with none of theirs yet (review N4).
  const none = total?.active === 0 && total.archived === 0 && !total.limitedToMyPatients;
  const limited =
    total?.limitedToMyPatients === true ||
    (state.kind === 'done' && state.answer.limitedToMyPatients);
  const clinic = facts.name ?? '';
  const headLine =
    total === undefined
      ? clinic
      : none
        ? text('headNone', { clinic })
        : total.limitedToMyPatients
          ? text('headMine', { clinic })
          : text('headCount', {
              clinic,
              count: total.active,
              // Grouped, «1,284»: the plural chooses the word, this is the number shown.
              shown: GROUPED.format(total.active),
            });

  const open = (id: string) => {
    void navigate({ to: '/patients/$id', params: { id } });
  };
  const onKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      now();
    }
    if (event.key === 'ArrowDown') {
      const first = list.current?.querySelector<HTMLElement>('a[data-record-nav], a[href]');
      if (first) {
        event.preventDefault();
        first.focus();
      }
    }
  };

  const newButton = canRegister ? (
    <Button
      variant="primary"
      startIcon="plus"
      onClick={() => {
        setForm({ kind: 'new' });
      }}
    >
      {text('newPatient')}
    </Button>
  ) : support ? (
    <ReadOnlyNote />
  ) : null;

  const results = state.kind === 'done' ? state.answer.results : [];
  const shownCount =
    state.kind === 'done' && state.answer.truncated
      ? text('resultsMany', { count: MAX_RESULTS })
      : text('resultsCount', { count: results.length });
  const foot = device === 'desktop' ? `${shownCount} · ${text('resultsKeys')}` : shownCount;

  return (
    <AppFrame
      current="patients"
      title={text('pageTitle')}
      description={headLine}
      actions={
        verifies ? (
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/patients/verify-phone" className={buttonLinkClass('secondary')}>
              {messaging('verifyPageTitle')}
            </Link>
            {newButton}
          </div>
        ) : (
          newButton
        )
      }
    >
      {none ? (
        <Card>
          <CardBody>
            <EmptyState
              art="jasmine"
              size="page"
              title={text('firstTitle')}
              description={text('firstText')}
              actions={
                canRegister && (
                  <Button
                    variant="primary"
                    onClick={() => {
                      setForm({ kind: 'new' });
                    }}
                  >
                    {text('newPatient')}
                  </Button>
                )
              }
            />
          </CardBody>
        </Card>
      ) : (
        <>
          <Card>
            <CardBody>
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-start gap-4">
                  <Input
                    className="min-w-0 flex-1 basis-(--shifa-width-80)"
                    type="search"
                    label={text('searchLabel')}
                    startIcon="magnifying-glass"
                    placeholder={text('searchPlaceholder')}
                    dir="auto"
                    autoComplete="off"
                    maxLength={TERM_MAX}
                    value={term}
                    onValueChange={setTerm}
                    onKeyDown={onKey}
                    hint={state.kind === 'short' ? text('searchShort') : text('searchPrivate')}
                  />
                  {canArchived && (
                    <div className="pt-7">
                      <Switch checked={archived} onCheckedChange={setArchived}>
                        {text('withArchived')}
                      </Switch>
                    </div>
                  )}
                </div>
                {state.kind === 'idle' && (
                  <div className="flex flex-wrap gap-2" aria-label={text('tipsLabel')}>
                    <Badge tone="outline" icon="user">
                      {text('tipName')}
                    </Badge>
                    <Badge tone="outline" icon="phone">
                      {text('tipPhone')}
                    </Badge>
                    <Badge tone="outline" icon="file-text">
                      {text('tipFile')}
                    </Badge>
                    <Badge tone="outline" icon="archive">
                      {text('tipPrevious')}
                    </Badge>
                  </div>
                )}
              </div>
            </CardBody>
          </Card>
          {limited && (
            <Callout tone="info" icon="stethoscope" title={text('mineTitle')}>
              {text('mineText')}
            </Callout>
          )}
          {state.kind === 'done' && state.answer.truncated && (
            <Callout tone="info" title={text('manyTitle', { count: MAX_RESULTS })}>
              {text('manyText', { term: state.term })}
            </Callout>
          )}
          {state.kind === 'rate' && (
            <Callout tone="warning" icon="clock" title={text('rateTitle')}>
              {text('rateText')}
            </Callout>
          )}
          {state.kind === 'idle' && (recent.data?.length ?? 0) > 0 && (
            <section className="flex flex-col gap-2">
              <h2 className="m-0 flex items-center gap-2 text-heading-sm leading-heading font-semibold">
                <Icon name="clock" />
                {text('recentTitle')}
              </h2>
              <RecordList
                aria-label={text('recentTitle')}
                items={(recent.data ?? []).map((r) => recentItem(text, r))}
                layout="tiles"
                size="sm"
                framed={false}
                onOpen={(id, event) => {
                  event.preventDefault();
                  open(id);
                }}
              />
            </section>
          )}
          {(state.kind === 'loading' || (state.kind === 'done' && results.length > 0)) && (
            <div ref={list}>
              <RecordList
                aria-label={text('resultsLabel')}
                items={results.map((r) => resultItem(text, r, device))}
                columns={resultColumns(text, device === 'tablet')}
                titleHeader={text('colPatient')}
                layout={phone ? 'stack' : 'table'}
                loading={state.kind === 'loading'}
                loadingLabel={text('searching')}
                footer={state.kind === 'done' ? foot : undefined}
                onOpen={(id, event) => {
                  event.preventDefault();
                  open(id);
                }}
              />
            </div>
          )}
          {state.kind === 'done' && results.length === 0 && (
            <Card>
              <CardBody>
                <EmptyState
                  icon="magnifying-glass"
                  title={text('noneTitle', { term: state.term })}
                  description={text(canRegister ? 'noneTextRegister' : 'noneText')}
                  actions={
                    <>
                      {canRegister && (
                        <Button
                          variant="primary"
                          onClick={() => {
                            setForm({ kind: 'new', name: splitName(state.term) });
                          }}
                        >
                          {text('registerTyped', { term: state.term })}
                        </Button>
                      )}
                      <Button
                        variant="secondary"
                        onClick={() => {
                          setTerm('');
                        }}
                      >
                        {text('clearSearch')}
                      </Button>
                    </>
                  }
                />
              </CardBody>
            </Card>
          )}
          {state.kind === 'error' && (
            <Card>
              <CardBody>
                <EmptyState
                  icon="warning"
                  title={text('searchFailedTitle')}
                  description={text('searchFailedText')}
                  actions={
                    <Button variant="primary" onClick={now}>
                      {text('retry')}
                    </Button>
                  }
                />
              </CardBody>
            </Card>
          )}
        </>
      )}
      {form && (
        <PatientFormHost
          target={form}
          onTarget={setForm}
          onClose={() => {
            setForm(null);
          }}
          onOpenChart={(id) => {
            setForm(null);
            open(id);
          }}
        />
      )}
    </AppFrame>
  );
}
