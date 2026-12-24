// The body of «هوية العيادة والطباعة» (slice A-08-08; `A08Branding`; spec A-08 criteria 28, 29, 32, 51,
// 52, 55): five sections over one draft, the paper beside them, and one save of the whole page over
// the version it was read at. What another manager saved meanwhile is laid under the draft.
import { DEFAULT_TIME_ZONE } from '@shifa/contracts';
import type { PrintingKey } from '@shifa/i18n';
import { Callout } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useMemo, useState } from 'react';
import { todayIn, wallClock } from '../../appointments/time.ts';
import type { PrintDoc } from '../../billing/print/print-docs.ts';
import { measureHtml, paperHtml } from '../../print/document-page.ts';
import { useShell } from '../../providers.tsx';
import { useBranches } from '../../team/data.ts';
import { clinicalResult, type ErrorBody } from '../data.ts';
import { typeOf } from '../files/formats.ts';
import { Leave } from '../leave.tsx';
import { Panel } from '../panel.tsx';
import { isClinicOf } from '../setup/data.ts';
import { Conflicts, type Who } from './branding-conflicts.tsx';
import {
  applied,
  bodyOf,
  changesOf,
  type Draft,
  EMPTY,
  problemsOf,
  withField,
  without,
} from './branding-draft.ts';
import {
  BranchesSection,
  Chips,
  IdentitySection,
  LayoutSection,
  ReceiptSection,
  type SectionProps,
} from './branding-sections.tsx';
import { type PrintSettings, printSettingsKey, useSavedLogo } from './data.ts';
import { pngUrlOf } from './picture-url.ts';
import { clinicOf, sampleOf, spacesNamed } from './sample.ts';
import { SamplePanel, type Shown } from './sample-panel.tsx';
import { SaveBar } from './save-bar.tsx';
import { type PrintingText, usePrintingText } from './text.ts';
import { usePrintImage } from './use-print-image.ts';

const TABS = {
  identity: 'tabIdentity',
  prescription: 'tabPrescription',
  report: 'tabReport',
  receipt: 'tabReceipt',
  branches: 'tabBranches',
} as const satisfies Record<string, PrintingKey>;
type Tab = keyof typeof TABS;

const TAB_ORDER = ['identity', 'prescription', 'report'] as const satisfies readonly Tab[];
const tabOf = (path: string): Tab =>
  path.startsWith('layouts.prescription')
    ? 'prescription'
    : path.startsWith('layouts.report')
      ? 'report'
      : 'identity';

const LOGO = 'branding.logo';

const receiptOf = (
  text: PrintingText,
  clinic: string,
  branch: string,
  logo: string | undefined,
): PrintDoc => {
  const amount = text('sampleAmount', { amount: '50,000' });
  return {
    width: 80,
    ...(logo === undefined ? {} : { logo }),
    clinic,
    branch,
    title: text('sampleReceipt'),
    number: '2026-000000',
    lines: [
      { kind: 'row', label: text('sampleService'), value: amount },
      { kind: 'rule' },
      { kind: 'row', label: text('sampleTotal'), value: amount, strong: true },
      { kind: 'note', text: text('sampleThanks') },
    ],
  };
};

export function BrandingForm({
  tenantId,
  branchId: here,
  read,
  readOnly,
}: {
  tenantId: string;
  /** The session's branch, whose address the sample shows. */
  branchId: string | null;
  read: PrintSettings;
  readOnly: boolean;
}) {
  const text = usePrintingText();
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>('identity');
  const [branch, setBranch] = useState(here ?? read.branches[0]?.id ?? '');
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [newLogo, setNewLogo] = useState<string | undefined>(undefined);
  const [measuring, setMeasuring] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [notice, setNotice] = useState<ReactNode>(null);
  const [conflicts, setConflicts] = useState<{ paths: readonly string[]; who: Who } | null>(null);
  const branches = useBranches(tenantId).data;
  const savedLogo = useSavedLogo(tenantId, read.branding.logo?.fileId ?? null);

  const page = applied(read, draft);
  const problems = problemsOf(page);
  const dirty = changesOf(read, draft).length > 0;
  const locked = readOnly || busy;
  const logo = page.branding.logo === null ? undefined : LOGO in draft ? newLogo : savedLogo.data;

  const onField: SectionProps['onField'] = (path, value) => {
    setSaved(false);
    setNotice(null);
    setDraft((held) => withField(held, path, value));
  };
  const picture = usePrintImage('logo', async ({ fileId, width, height }, chosen) => {
    setNewLogo(await pngUrlOf(chosen, (await typeOf(chosen)) === 'image/png'));
    onField(LOGO, { fileId, width: width ?? 1, height: height ?? 1 });
  });

  const shownBranch = tab === 'branches' ? branch : (here ?? read.branches[0]?.id ?? null);
  const clinic = clinicOf(page, shownBranch, branches);
  const lacking = [
    ...(page.branding.showAddress && clinic.address === null ? (['showAddress'] as const) : []),
    ...(page.branding.showPhones && clinic.phones.length === 0 ? (['showPhones'] as const) : []),
  ];
  // A field that cannot be saved may be on another section: the bar names it.
  const wrong = TAB_ORDER.find((t) => Object.keys(problems).some((path) => tabOf(path) === t));
  const kind = tab === 'report' ? 'report' : 'prescription';
  const layout = page.layouts[kind];
  const measures = measuring && (tab === 'prescription' || tab === 'report');
  const today = todayIn(DEFAULT_TIME_ZONE);
  const sample = JSON.stringify([clinic, layout]);
  const html = useMemo(() => {
    const [of, how] = JSON.parse(sample) as [typeof clinic, typeof layout];
    return measures
      ? measureHtml(how.paper)
      : paperHtml(sampleOf(text, of, how, today, kind), {
          logo: logo ?? null,
          signature: null,
          stamp: null,
        });
    // Without `text`: a new function at each render that says the same words.
  }, [sample, measures, logo, today, kind]);
  const shown: Shown =
    tab === 'receipt'
      ? {
          kind: 'receipt',
          doc: receiptOf(
            text,
            clinic.name,
            read.branches.find((b) => b.id === shownBranch)?.name ?? '',
            logo,
          ),
        }
      : {
          kind: measures ? 'measure' : 'paper',
          html,
          named: measures ? undefined : spacesNamed(text, html, layout),
          size: layout.paper,
        };

  function stale({ stale: change, printSettings: now, changedFields = [] }: ErrorBody): void {
    if (now === undefined) return;
    const at = change?.updatedAt;
    const who = {
      name: change?.updatedByName ?? null,
      time: at === undefined ? null : wallClock(at, DEFAULT_TIME_ZONE),
    };
    queryClient.setQueryData(printSettingsKey(tenantId), now);
    // Only what both changed, to different values, needs a choice.
    const both = changesOf(now, draft).filter((path) => changedFields.includes(path));
    setConflicts(both.length === 0 ? null : { paths: both, who });
    setNotice(
      <Callout
        tone="warning"
        title={
          who.name === null || who.time === null
            ? text('staleTitleNoName')
            : text('staleTitle', { name: who.name, time: who.time })
        }
      >
        {text('staleText')}
      </Callout>,
    );
  }

  async function save(): Promise<void> {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    const result = await clinicalResult(() =>
      shell.api.PUT('/clinic/print-settings', { body: bodyOf(page) }),
    );
    // Signed out or in another clinic meanwhile: the answer is nobody's here.
    if (!isClinicOf(queryClient, tenantId)) return;
    setBusy(false);
    if (result.kind === 'ok') {
      queryClient.setQueryData(printSettingsKey(tenantId), result.value);
      setDraft(EMPTY);
      setSaved(true);
      return;
    }
    if (result.kind === 'refused' && result.code === 'stale') {
      stale(result.error);
      return;
    }
    const gone = result.kind === 'refused' && result.code === 'file_not_found';
    if (gone) setDraft((held) => without(held, LOGO));
    setNotice(
      <Callout tone="danger" title={text('saveFailedTitle')}>
        {text(
          gone ? 'saveImageGone' : result.kind === 'refused' ? 'saveRefused' : 'saveFailedText',
        )}
      </Callout>,
    );
  }

  const settle = (path: string) => {
    setNotice(null);
    setConflicts((held) => {
      const left = held?.paths.filter((p) => p !== path) ?? [];
      return held === null || left.length === 0 ? null : { ...held, paths: left };
    });
  };
  const section: SectionProps = { page, problems, locked, onField };
  return (
    <>
      {saved && !dirty && (
        <Callout tone="success" title={text('savedTitle')}>
          {text('savedText')}
        </Callout>
      )}
      {page.branding.logo === null && picture.upload.kind !== 'sending' && (
        <Callout tone="info" title={text('noLogoTitle')}>
          {text('noLogoText')}
        </Callout>
      )}
      {savedLogo.isError && !(LOGO in draft) && (
        <Callout tone="warning">{text('pictureFailed')}</Callout>
      )}
      {conflicts !== null && (
        <Conflicts
          page={read}
          draft={draft}
          paths={conflicts.paths}
          who={conflicts.who}
          onMine={settle}
          onTheirs={(path) => {
            setDraft((held) => without(held, path));
            settle(path);
          }}
        />
      )}
      <Chips
        label={text('sections')}
        value={tab}
        items={Object.entries(TABS).map(([value, key]) => ({ value, label: text(key) }))}
        onPick={(next) => {
          setTab(next as Tab);
          setMeasuring(false);
        }}
      />
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-5">
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-3">
          <Panel title={text(tab === 'branches' ? 'branchesTitle' : TABS[tab])}>
            <div className="flex flex-col gap-4">
              {tab === 'identity' && (
                <IdentitySection
                  {...section}
                  logo={logo}
                  missing={branches === undefined ? [] : lacking}
                  upload={picture.upload}
                  onPick={picture.pick}
                  onRemove={() => {
                    picture.clear();
                    onField(LOGO, null);
                  }}
                />
              )}
              {(tab === 'prescription' || tab === 'report') && (
                <LayoutSection
                  key={tab}
                  {...section}
                  kind={tab}
                  measuring={measuring}
                  onMeasure={() => {
                    setMeasuring((on) => !on);
                  }}
                />
              )}
              {tab === 'receipt' && <ReceiptSection />}
              {tab === 'branches' && (
                <BranchesSection {...section} branchId={branch} onBranch={setBranch} />
              )}
            </div>
          </Panel>
        </div>
        <div className="min-w-0 lg:sticky lg:top-4 lg:col-span-2">
          <SamplePanel key={tab} shown={shown} dirty={dirty} locked={locked} />
        </div>
      </div>
      {!dirty && notice}
      {dirty && (
        <SaveBar
          busy={busy}
          blocked={
            readOnly ||
            conflicts !== null ||
            Object.keys(problems).length > 0 ||
            picture.upload.kind === 'sending'
          }
          notice={notice}
          fix={
            wrong === undefined || wrong === tab
              ? null
              : text('fixFirst', { section: text(TABS[wrong]) })
          }
          onDiscard={() => {
            setDraft(EMPTY);
            setNotice(null);
            setConflicts(null);
          }}
          onSave={() => void save()}
        />
      )}
      <Leave dirty={dirty} />
    </>
  );
}
