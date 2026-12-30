// A consent on paper (slice B-02-10; spec B-02c criterion 9; design/screens/dental-plans/consent-paper,
// consent-photo): the page with empty lines, then its photo once the patient signed it by hand.
import { Callout, Checkbox, DatePicker } from '@shifa/ui';
import { useEffect, useRef, useState } from 'react';
import { todayIn } from '../../appointments/time.ts';
import { printDocument } from '../../print/document-page.ts';
import { useShell } from '../../providers.tsx';
import { clinicalResult } from '../data.ts';
import { PaperPreview, type Printable } from '../documents/paper.tsx';
import { PhotoField } from '../files/photo-field.tsx';
import { usePhoto } from '../files/use-photo.ts';
import { Ask } from '../plans/ask.tsx';
import { type Said, SaidCallout } from '../plans/said.tsx';
import { useSameMember } from '../same-member.ts';
import type { Consent } from './data.ts';
import type { EndProps } from './ends.tsx';
import type { ConsentWords } from './place.ts';
import { notDoneSaid, useConsentWrite } from './use-consent-write.ts';
import { treatmentsWords } from './words.ts';

export function ConsentPaperDialog({
  consent,
  isMinor,
  words: { text },
  online,
  onPrinted,
  onClose,
}: {
  consent: Pick<Consent, 'id'>;
  /** Under eighteen: a parent or guardian signs it. */
  isMinor: boolean;
  words: ConsentWords;
  online: boolean;
  /** It is with the printer: its photo is waited for. */
  onPrinted: () => void;
  onClose: () => void;
}) {
  const { shell } = useShell();
  const sameMember = useSameMember();
  const [paper, setPaper] = useState<Printable>();
  const [said, setSaid] = useState<Said | null>(null);
  const [busy, setBusy] = useState<'read' | 'print' | null>('read');
  const { id } = consent;
  const read = async () => {
    setBusy('read');
    setSaid(null);
    const result = await clinicalResult(() =>
      shell.api.POST('/clinical/consents/{id}/print', { params: { path: { id } } }),
    );
    setBusy(null);
    if (result.kind === 'ok') setPaper(result.value);
    else if (result.kind === 'noAnswer') setSaid({ tone: 'danger', words: text('paperFailed') });
    else setSaid(notDoneSaid(text, result));
  };
  const first = useRef(read);
  useEffect(() => {
    void first.current();
  }, []);
  const print = async () => {
    if (paper === undefined) return;
    setBusy('print');
    setSaid(null);
    try {
      await printDocument(paper.page, paper.images, sameMember());
      onPrinted();
    } catch {
      setSaid({ tone: 'danger', words: text('paperNotOpened') });
    } finally {
      setBusy(null);
    }
  };
  const isFailed = paper === undefined && busy === null;
  return (
    <Ask
      title={text('paperTitle')}
      about={text(isMinor ? 'paperTextMinor' : 'paperText')}
      wide
      ok={text(isFailed ? 'retry' : 'paperPrint')}
      off={isFailed ? !online : paper === undefined}
      busy={busy === 'print'}
      icon={isFailed ? undefined : 'printer'}
      onOk={() => void (isFailed ? read() : print())}
      onClose={onClose}
      text={text}
    >
      <Callout title={text('paperSaferTitle')}>{text('paperSaferText')}</Callout>
      {said !== null && <SaidCallout said={said} />}
      {!isFailed && (
        <PaperPreview
          paper={paper}
          loading={paper === undefined}
          wide
          label={text('paperLabel')}
          caption={text('paperCaption')}
        />
      )}
    </Ask>
  );
}

export function PhotoOfPaperDialog({
  consent,
  of: { patient, zone, visitId },
  words: { text, plans },
  online,
  onDone,
  onStale,
  onClose,
}: EndProps & { consent: Consent }) {
  const photo = usePhoto(patient.id);
  const { busy, said, write } = useConsentWrite(text, onStale);
  const [day, setDay] = useState<string | null>(() => todayIn(zone));
  const [sure, setSure] = useState(false);
  /** The photo is on the chart already, whatever becomes of the consent. */
  const [attached, setAttached] = useState<{ fileId: string; id: string } | null>(null);
  const { fileId } = photo;

  const save = async () => {
    if (fileId === null || day === null) return;
    let attachmentId = attached?.fileId === fileId ? attached.id : null;
    if (attachmentId === null) {
      const file = { fileId, type: 'other' as const, paperDate: day, visitId };
      const kept = await write('attach', file, (api, commandId) =>
        api.POST('/clinical/patients/{id}/attachments', {
          params: { path: { id: patient.id } },
          body: { ...file, commandId },
        }),
      );
      if (kept === null) return;
      attachmentId = kept.value.id;
      setAttached({ fileId, id: attachmentId });
    }
    const body = { expectVersion: consent.version, attachmentId, signedOn: day, signer: null };
    const end = await write('paper', [consent.id, body], (api, commandId) =>
      api.POST('/clinical/consents/{id}/paper', {
        params: { path: { id: consent.id } },
        body: { ...body, commandId },
      }),
    );
    if (end !== null) onDone(end.value);
  };
  return (
    <Ask
      title={text('photoTitle')}
      ok={text('photoSave')}
      off={!online || fileId === null || day === null || !sure}
      busy={busy !== null}
      onOk={() => void save()}
      onClose={onClose}
      text={text}
    >
      <PhotoField label={text('photoPick')} photo={photo} disabled={busy !== null} />
      <DatePicker
        label={text('photoDay')}
        required
        max={todayIn(zone)}
        maxMessage={text('futureDate')}
        value={day}
        onValueChange={setDay}
      />
      <Checkbox checked={sure} onCheckedChange={setSure}>
        {text('photoSure', { what: treatmentsWords(plans, consent.items) })}
      </Checkbox>
      {said !== null && <SaidCallout said={said} />}
    </Ask>
  );
}
