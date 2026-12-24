// The body of «طباعتي» (slice A-08-08; `A08MyPrint`; spec A-08 criteria 30, 31, 53): how the doctor's name
// is printed, their pictures, what a document starts with, and a sample that follows all of it.
import { DEFAULT_TIME_ZONE, PRINT_RULES } from '@shifa/contracts';
import type { PrintingKey } from '@shifa/i18n';
import { Callout, Input, Select } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useMemo, useState } from 'react';
import { useActiveClinic, useSignedIn } from '../../account/data.ts';
import { todayIn } from '../../appointments/time.ts';
import { type PageData, type PageImages, paperHtml } from '../../print/document-page.ts';
import { useShell } from '../../providers.tsx';
import { clinicalResult } from '../data.ts';
import { HtmlPreview } from '../documents/paper.tsx';
import { Leave } from '../leave.tsx';
import { Panel } from '../panel.tsx';
import { isClinicOf } from '../setup/data.ts';
import { Choice } from './branding-sections.tsx';
import {
  type BlankSheet,
  type ImageKind,
  type PrintProfile,
  printProfileKey,
  useMyImage,
  useMyLetterhead,
} from './data.ts';
import {
  bodyOf,
  isDirty,
  type MyDraft,
  merged,
  type NewImage,
  NOTHING,
  without,
} from './my-print-draft.ts';
import { sampleOf, spacesNamed } from './sample.ts';
import { useSettled } from './sample-panel.tsx';
import { SaveBar } from './save-bar.tsx';
import { type ImageProps, SigningPanel } from './signing-images.tsx';
import { usePrintingText } from './text.ts';
import { type PrintPurpose, usePrintImage } from './use-print-image.ts';

/** Until the letterhead is read, or where it cannot be: the clinic's name on the usual paper. */
const plainSheet = (name: string): Pick<BlankSheet, 'clinic' | 'layout' | 'logo'> => ({
  clinic: { name, secondLine: null, footer: null, address: null, phones: [], logo: null },
  layout: {
    paper: 'a5',
    header: 'system',
    topMm: 35,
    bottomMm: 20,
    logo: 'right',
    text: 'normal',
    fileNumber: true,
  },
  logo: null,
});

function useImage(
  tenantId: string,
  kind: ImageKind & PrintPurpose,
  read: PrintProfile,
  draft: MyDraft,
  onSent: (image: NewImage) => void,
) {
  const sending = usePrintImage(kind, ({ fileId, previews }) => {
    if (previews === undefined) throw new Error('no previews of a signing picture');
    onSent({ fileId, previews, clean: true });
  });
  const saved = useMyImage(tenantId, kind, read[kind]);
  const sent = draft[kind];
  const url =
    sent === undefined
      ? read[kind] === null
        ? undefined
        : saved.data
      : sent.previews[sent.clean ? 'cleaned' : 'original'];
  return { sending, sent, url, unread: sent === undefined && saved.isError };
}

export function MyPrintForm({
  tenantId,
  read,
  online,
  reload,
}: {
  tenantId: string;
  read: PrintProfile;
  online: boolean;
  /** Reads again, after another device's save. */
  reload: () => Promise<unknown>;
}) {
  const text = usePrintingText();
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const session = useSignedIn();
  const clinicName = useActiveClinic(session)?.name ?? '';
  const branchId = session?.branchId ?? null;
  const [draft, setDraft] = useState<MyDraft>(NOTHING);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<'saved' | ImageKind | null>(null);
  const [notice, setNotice] = useState<ReactNode>(null);
  const change = (next: MyDraft) => {
    setDone(null);
    setNotice(null);
    setDraft((held) => ({ ...held, ...next }));
  };
  const signature = useImage(tenantId, 'signature', read, draft, (image) => {
    change({ signature: image });
  });
  const stamp = useImage(tenantId, 'stamp', read, draft, (image) => {
    change({ stamp: image });
  });
  const letterhead = useMyLetterhead(tenantId, branchId).data;

  const now = merged(read, draft);
  const dirty = isDirty(read, draft);
  const locked = !online || busy;
  const specialty = now.specialty ?? '';
  const stored = (next: PrintProfile) => {
    queryClient.setQueryData(printProfileKey(tenantId), next);
  };
  const stale = async () => {
    await reload();
    setNotice(
      <Callout tone="warning" title={text('myStaleTitle')}>
        {text('myStaleText')}
      </Callout>,
    );
  };

  async function save(): Promise<void> {
    const body = bodyOf(read, draft);
    if (body === null || busy) return;
    setBusy(true);
    setNotice(null);
    const result = await clinicalResult(() => shell.api.PUT('/me/print-profile', { body }));
    // Signed out or in another clinic meanwhile: the answer is nobody's here.
    if (!isClinicOf(queryClient, tenantId)) return;
    setBusy(false);
    if (result.kind === 'ok') {
      stored(result.value);
      setDraft(NOTHING);
      setDone('saved');
      return;
    }
    if (result.kind === 'refused' && result.code === 'stale') {
      await stale();
      return;
    }
    const gone = result.kind === 'refused' && result.code === 'file_not_found';
    if (gone) setDraft((held) => without(held, 'signature', 'stamp'));
    const why: PrintingKey = gone
      ? 'saveImageGone'
      : result.kind === 'refused'
        ? 'saveRefused'
        : 'saveFailedText';
    setNotice(
      <Callout tone="danger" title={text('saveFailedTitle')}>
        {text(why)}
      </Callout>,
    );
  }

  const removal = (kind: ImageKind) => async () => {
    const result = await clinicalResult(() =>
      shell.api.DELETE('/me/print-profile/images/{kind}', {
        params: { path: { kind }, query: { expectVersion: read.version } },
      }),
    );
    if (!isClinicOf(queryClient, tenantId)) return;
    if (result.kind === 'refused' && result.code === 'stale') {
      await stale();
      return;
    }
    // Gone already: another device took it away.
    if (result.kind === 'refused' && result.status === 404) {
      await reload();
      return;
    }
    if (result.kind !== 'ok') throw new Error('not removed');
    stored(result.value);
    if (kind === 'signature') setDraft((held) => without(held, 'defaultSigning'));
    setNotice(null);
    setDone(kind);
  };
  const imageOf = (kind: ImageKind, of: typeof signature): ImageProps => ({
    kind,
    url: of.url,
    sent: of.sent,
    sending: of.sending,
    has: now[kind] !== null,
    locked,
    onSent: (image) => {
      if (image !== undefined) change({ [kind]: image });
      else setDraft((held) => without(held, kind));
    },
    onRemove: removal(kind),
  });

  const { clinic, layout, logo } = letterhead ?? plainSheet(clinicName);
  const byImage = now.defaultSigning === 'image';
  const page: PageData = {
    ...sampleOf(text, clinic, layout, todayIn(DEFAULT_TIME_ZONE)),
    doctor: {
      title: now.title,
      name: read.name,
      specialty: specialty.trim() === '' ? null : specialty.trim(),
      licence:
        (now.licence ?? '').trim() === ''
          ? null
          : { kind: now.licenceKind, number: (now.licence ?? '').trim() },
    },
    signing: now.defaultSigning,
    stamped: byImage && now.stamp !== null,
  };
  const images: PageImages = {
    logo,
    signature: byImage ? (signature.url ?? null) : null,
    stamp: byImage ? (stamp.url ?? null) : null,
  };
  const sample = useSettled(JSON.stringify([page, images]));
  const html = useMemo(() => {
    const [of, pictures] = JSON.parse(sample) as [PageData, PageImages];
    const paper = paperHtml(of, pictures);
    return spacesNamed(text, paper, of.layout) ?? paper;
    // Without `text`: a new function at each render that says the same words.
  }, [sample]);

  return (
    <>
      {done !== null && !dirty && (
        <Callout
          tone="success"
          title={text(
            done === 'saved'
              ? 'savedTitle'
              : done === 'stamp'
                ? 'stampRemovedTitle'
                : 'signatureRemovedTitle',
          )}
        >
          {text(done === 'saved' ? 'mySavedText' : 'removedText')}
        </Callout>
      )}
      {!dirty && notice}
      {(signature.unread || stamp.unread) && (
        <Callout tone="warning">{text('pictureFailed')}</Callout>
      )}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-5">
        <div className="flex min-w-0 flex-col gap-5 lg:col-span-3">
          <Panel title={text('nameTitle')}>
            <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
              <Select
                label={text('title')}
                value={now.title}
                disabled={locked}
                items={[
                  { value: 'dr', label: text('titleDr') },
                  { value: 'prof_dr', label: text('titleProf') },
                ]}
                onValueChange={(title) => {
                  change({ title: title === 'prof_dr' ? 'prof_dr' : 'dr' });
                }}
              />
              <div className="flex flex-col gap-1">
                <span className="text-data leading-body">{text('name')}</span>
                <bdi className="text-body leading-heading font-semibold">{read.name}</bdi>
                <span className="text-caption leading-body text-text-muted">
                  {text('nameFrom')}
                </span>
              </div>
            </div>
            <Input
              label={text('specialty')}
              required
              maxLength={PRINT_RULES.specialtyMax}
              disabled={locked}
              value={specialty}
              // Missing at the first opening too, but said once something else is to be saved.
              error={dirty && specialty.trim() === '' ? text('specialtyMissing') : undefined}
              onValueChange={(value) => {
                change({ specialty: value });
              }}
            />
            <Choice
              label={text('licenceKind')}
              value={now.licenceKind}
              disabled={locked}
              items={[
                { value: 'licence', label: text('licenceLicence') },
                { value: 'syndicate', label: text('licenceSyndicate') },
              ]}
              onChange={(value) => {
                change({ licenceKind: value === 'syndicate' ? 'syndicate' : 'licence' });
              }}
            />
            <Input
              label={text(now.licenceKind === 'syndicate' ? 'syndicateNumber' : 'licenceNumber')}
              maxLength={PRINT_RULES.licenceMax}
              dir="ltr"
              disabled={locked}
              value={now.licence ?? ''}
              onValueChange={(value) => {
                change({ licence: value });
              }}
            />
            <span className="text-caption leading-body text-text-muted">{text('licenceText')}</span>
          </Panel>
          <SigningPanel
            images={[imageOf('signature', signature), imageOf('stamp', stamp)]}
            signing={now.defaultSigning}
            hasSignature={now.signature !== null}
            locked={locked}
            onSigning={(defaultSigning) => {
              change({ defaultSigning });
            }}
          />
        </div>
        <section
          aria-label={text('sampleLabel')}
          className="min-w-0 lg:sticky lg:top-4 lg:col-span-2"
        >
          <HtmlPreview
            html={html}
            size={layout.paper}
            wide={layout.paper === 'a4'}
            label={text('sample')}
            caption={text('sample')}
          />
        </section>
      </div>
      {dirty && (
        <SaveBar
          busy={busy}
          blocked={
            !online ||
            specialty.trim() === '' ||
            [signature, stamp].some((of) => of.sending.upload.kind === 'sending')
          }
          notice={notice}
          onDiscard={() => {
            setDraft(NOTHING);
            setNotice(null);
          }}
          onSave={() => void save()}
        />
      )}
      <Leave dirty={dirty} />
    </>
  );
}
