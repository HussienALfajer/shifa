// «أدوية العيادة» (slice A-08-07; drawing `A08ClinicDrugs`; spec A-08 criteria 4, 54): the drugs the
// clinic's doctors added because the platform's list has none, for the owner from the settings and
// for a doctor from their account. What one may do with each is the server's `allowed`; none is
// deleted. A support session reads.

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  Button,
  Callout,
  EmptyState,
  Input,
  SkeletonGroup,
  SkeletonText,
  ToggleChip,
  useToast,
} from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import { AppFrame } from '../../account/app-frame.tsx';
import { useSignedIn } from '../../account/data.ts';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { useShell } from '../../providers.tsx';
import { useReadOnly } from '../../support/support-banner.tsx';
import { Crumbs } from '../crumbs.tsx';
import { Panel } from '../panel.tsx';
import { drugWords } from '../prescription/model.ts';
import { useSetupText } from '../setup/text.ts';
import { Rows } from '../templates/rows.tsx';
import { useTemplateText } from '../templates/text.ts';
import { useClinicalText } from '../text.ts';
import { Whole } from '../whole.tsx';
import { type ClinicDrug, changeClinicDrug, mayOpen, useClinicDrugs } from './data.ts';
import { DrugForm } from './drug-form.tsx';
import { DrugRow } from './drug-row.tsx';

/** From «حسابي», as a doctor opens it. */
export function MyClinicDrugsPage() {
  const clinical = useClinicalText();
  return (
    <ClinicDrugsPage
      current="account"
      from={
        <Link key="account" to="/account">
          {clinical('myAccount')}
        </Link>
      }
    />
  );
}

/** From «الإعدادات», as the owner opens it. */
export function ClinicDrugsSettingsPage() {
  const setup = useSetupText();
  return (
    <ClinicDrugsPage
      current="settings"
      from={
        <Link key="settings" to="/settings">
          {setup('crumbSettings')}
        </Link>
      }
    />
  );
}

function ClinicDrugsPage({ current, from }: { current: 'account' | 'settings'; from: ReactNode }) {
  const text = useTemplateText();
  const session = useSignedIn();
  return (
    <AppFrame current={current} title="" description="">
      <Crumbs items={[from, text('clinicDrugs')]} />
      {session !== undefined &&
        (mayOpen(session) ? (
          <ClinicDrugs />
        ) : (
          <Whole
            icon="eye-slash"
            title={text('clinicDrugsDeniedTitle')}
            text={text('clinicDrugsDeniedText')}
            action={undefined}
          />
        ))}
    </AppFrame>
  );
}

function ClinicDrugs() {
  const text = useTemplateText();
  const toast = useToast();
  const { shell } = useShell();
  const online = useOnline();
  const support = useReadOnly();
  const list = useClinicDrugs(true);
  const [form, setForm] = useState<{ edited: ClinicDrug | null } | null>(null);
  const [archiving, setArchiving] = useState<ClinicDrug | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const { found, state, term } = list;
  const writes = online && !support;

  const stale = () => {
    toast.show({
      type: 'warning',
      title: text('changedElsewhere'),
      description: text('changedElsewhereText'),
    });
    list.again();
  };
  const archive = async ({ drug, version }: ClinicDrug) => {
    const result = await changeClinicDrug(shell.api, drug.id, {
      expectVersion: version,
      state: 'archived',
    });
    if (result.kind === 'refused' && result.code === 'stale') stale();
    else if (result.kind !== 'ok') throw new Error('not archived');
    else {
      toast.show({ type: 'success', title: text('archived', { name: drugWords(drug) }) });
      list.again();
    }
    setArchiving(null);
  };
  const restore = async ({ drug, version }: ClinicDrug) => {
    setBusy(drug.id);
    const result = await changeClinicDrug(shell.api, drug.id, {
      expectVersion: version,
      state: 'active',
    });
    setBusy(null);
    if (result.kind === 'ok') {
      toast.show({ type: 'success', title: text('restored', { name: drugWords(drug) }) });
      list.again();
    } else if (result.kind === 'refused' && result.code === 'stale') stale();
    else
      toast.show({
        type: 'error',
        title: text(
          result.kind === 'refused' && result.code === 'duplicate_drug'
            ? 'restoreDuplicate'
            : 'changeFailed',
        ),
      });
  };

  let body: ReactNode;
  if (found === null && list.failed)
    body = (
      <EmptyState
        icon="warning"
        title={text('clinicDrugsFailed')}
        description={text('failedText')}
        actions={
          <Button variant="primary" onClick={list.again}>
            {text('retry')}
          </Button>
        }
      />
    );
  else if (found === null)
    body = (
      <SkeletonGroup label={text('clinicDrugsLoading')}>
        <SkeletonText lines={6} />
      </SkeletonGroup>
    );
  else {
    const searched = term.trim() !== '';
    const archived = state === 'archived';
    body = (
      <>
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-0 flex-1 basis-(--shifa-width-60)">
            <Input
              type="search"
              label={text('search')}
              placeholder={text('searchPlaceholder')}
              value={term}
              disabled={!online}
              onValueChange={list.type}
            />
          </div>
          <div role="group" aria-label={text('filterState')} className="flex flex-wrap gap-2 pb-1">
            <ToggleChip
              pressed={!archived}
              disabled={!online}
              onClick={() => {
                list.show('active');
              }}
            >
              {text('filterActive', { count: found.counts.active })}
            </ToggleChip>
            <ToggleChip
              pressed={archived}
              disabled={!online}
              onClick={() => {
                list.show('archived');
              }}
            >
              {text('filterArchived', { count: found.counts.archived })}
            </ToggleChip>
          </div>
        </div>
        <span role="status" className="sr-only">
          {list.reading ? text('searching') : ''}
        </span>
        {list.failed && (
          <Callout
            tone="danger"
            action={
              <Button variant="secondary" size="sm" onClick={list.again}>
                {text('retry')}
              </Button>
            }
          >
            {text('clinicDrugsFailed')}
          </Callout>
        )}
        {found.items.length === 0 ? (
          !list.reading && (
            <EmptyState
              icon={searched ? 'magnifying-glass' : 'archive'}
              title={text(
                searched ? 'searchEmptyTitle' : archived ? 'archivedEmptyTitle' : 'drugsEmptyTitle',
              )}
              description={text(
                searched ? 'searchEmptyText' : archived ? 'archivedEmptyText' : 'drugsEmptyText',
              )}
            />
          )
        ) : (
          <Rows label={text('clinicDrugs')}>
            {found.items.map((item) => (
              <DrugRow
                key={item.drug.id}
                item={item}
                writes={writes}
                busy={busy === item.drug.id}
                onEdit={() => {
                  setForm({ edited: item });
                }}
                onArchive={() => {
                  setArchiving(item);
                }}
                onRestore={() => restore(item)}
              />
            ))}
          </Rows>
        )}
        {found.next !== null && (
          <div>
            <Button loading={list.reading} disabled={!online} onClick={list.more}>
              {text('more')}
            </Button>
          </div>
        )}
      </>
    );
  }
  return (
    <div data-testid="clinic-drugs" className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex min-w-0 flex-1 basis-(--shifa-width-60) flex-col gap-1">
          <h1 className="m-0 text-heading-md leading-heading font-semibold">
            {text('clinicDrugs')}
          </h1>
          <p className="m-0 text-data leading-body text-text-muted">{text('clinicDrugsText')}</p>
        </div>
        {!support && (
          <Button
            variant="primary"
            startIcon="plus"
            disabled={!writes || found === null}
            onClick={() => {
              setForm({ edited: null });
            }}
          >
            {text('drugAdd')}
          </Button>
        )}
      </div>
      {!online && (
        <Callout tone="warning" icon="wifi-slash" title={text('offlineTitle')}>
          {text('clinicDrugsOffline')}
        </Callout>
      )}
      <Panel title={text('clinicDrugs')} titleHidden>
        {body}
      </Panel>
      {form !== null && (
        <DrugForm
          edited={form.edited}
          name={state === 'active' && found?.items.length === 0 ? term.trim() : ''}
          online={online}
          onClose={() => {
            setForm(null);
          }}
          onSaved={({ drug }, how) => {
            setForm(null);
            toast.show({
              type: 'success',
              title: text(how === 'restored' ? 'restored' : 'drugSaved', {
                name: drugWords(drug),
              }),
            });
            list.again();
          }}
        />
      )}
      {archiving !== null && (
        <AlertDialog
          open
          onOpenChange={(open) => {
            if (!open) setArchiving(null);
          }}
        >
          <AlertDialogContent
            tone="danger"
            title={text('archiveTitle', { name: drugWords(archiving.drug) })}
            description={text('archiveText')}
          >
            <AlertDialogCancel>{text('back')}</AlertDialogCancel>
            <AlertDialogAction
              variant="danger"
              errorText={text('archiveFailed')}
              onAction={() => archive(archiving)}
            >
              {text('archive')}
            </AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}
