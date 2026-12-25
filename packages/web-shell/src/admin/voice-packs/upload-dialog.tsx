// «ارفع حزمة صوت» (slice A-10-05; drawing `A10VoicePacks`; spec A-10 criterion 8): the generator's file,
// sent in chunks that go on after a cut, then checked by machine sound by sound. A refused pack
// says which sounds and why; nothing of it reaches a clinic.
import { VOICE_PACK_RULES } from '@shifa/contracts';
import type { VoicePacksKey } from '@shifa/i18n';
import { Button, Callout, Dialog, DialogActions, DialogContent, Icon, Spinner } from '@shifa/ui';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { sha256Of } from '../../clinical/files/formats.ts';
import { useShell } from '../../providers.tsx';
import { usePacksText, type VoicePack } from './data.ts';
import { type SendPack, sendPack } from './send-pack.ts';
import { Problems } from './versions-card.tsx';
import { megabytes } from './words.ts';

type Begun = Extract<SendPack, { kind: 'lost' }>['upload'];

type Step =
  | { at: 'choose'; wrong: 'tooBig' | 'emptyFile' | 'unreadable' | null }
  | { at: 'sending'; file: File; sent: number }
  | { at: 'lost'; file: File; from: Begun }
  | { at: 'refused'; code: string }
  /** The server has it and listens to it. */
  | { at: 'checking'; packId: string };

const REFUSED: Readonly<Record<string, [VoicePacksKey, VoicePacksKey]>> = {
  not_a_pack: ['notPackTitle', 'notPackText'],
  checksum_mismatch: ['damagedTitle', 'damagedText'],
  version_taken: ['takenTitle', 'takenText'],
};
const REFUSED_ELSE: [VoicePacksKey, VoicePacksKey] = ['refusedTitle', 'refusedText'];

const Done = ({ children }: { children: ReactNode }) => (
  <span className="flex items-start gap-2">
    <span className="text-status-success-fg">
      <Icon name="check-circle" />
    </span>
    <span className="min-w-0">{children}</span>
  </span>
);

export function UploadDialog({
  packs,
  onSent,
  onReread,
  onAccepted,
  onClose,
}: {
  /** The versions as they are read again while one is checked. */
  packs: readonly VoicePack[];
  /** The server made a version of the file. */
  onSent: (pack: VoicePack) => void;
  /** Reads the versions again; answers them. */
  onReread: () => Promise<readonly VoicePack[]>;
  onAccepted: (pack: VoicePack) => void;
  onClose: () => void;
}) {
  const text = usePacksText();
  const { shell } = useShell();
  const [step, setStep] = useState<Step>({ at: 'choose', wrong: null });
  const picker = useRef<HTMLInputElement>(null);
  const work = useRef<AbortController | null>(null);
  const max = { size: VOICE_PACK_RULES.maxBytes / (1024 * 1024) };
  useEffect(
    () => () => {
      work.current?.abort();
    },
    [],
  );

  const checked = step.at === 'checking' ? packs.find((p) => p.id === step.packId) : undefined;
  const failed = checked?.state === 'failed' ? checked : null;
  const accepted = checked && checked.state !== 'checking' && !failed ? checked : null;
  const told = useRef(onAccepted);
  told.current = onAccepted;
  useEffect(() => {
    if (accepted) told.current(accepted);
  }, [accepted]);

  const send = async (file: File, from: Begun) => {
    const mine = new AbortController();
    work.current?.abort();
    work.current = mine;
    const before = new Set(packs.map((p) => p.id));
    setStep({ at: 'sending', file, sent: from?.offset ?? 0 });
    const bytes = await file.arrayBuffer().catch(() => null);
    // Changed or taken away since it was chosen.
    if (bytes === null) {
      if (work.current !== mine) return;
      setStep({ at: 'choose', wrong: 'unreadable' });
      return;
    }
    const outcome = await sendPack(
      shell.api,
      file,
      await sha256Of(bytes),
      from,
      (sent) => {
        if (!mine.signal.aborted) setStep({ at: 'sending', file, sent });
      },
      mine.signal,
    );
    if (mine.signal.aborted || outcome.kind === 'stopped') return;
    if (outcome.kind === 'refused') {
      setStep({ at: 'refused', code: outcome.code });
      return;
    }
    if (outcome.kind === 'sent') {
      onSent(outcome.pack);
      setStep({ at: 'checking', packId: outcome.pack.id });
      return;
    }
    // The pack was made and only the answer was lost: it is among the versions already.
    const made = outcome.upload?.offset === file.size || outcome.upload === null;
    const pack = made ? (await onReread()).find((p) => !before.has(p.id)) : undefined;
    setStep(
      pack ? { at: 'checking', packId: pack.id } : { at: 'lost', file, from: outcome.upload },
    );
  };
  const begin = (file: File, from: Begun) =>
    void send(file, from).catch(() => {
      setStep({ at: 'lost', file, from });
    });
  const pick = (file: File | undefined) => {
    if (!file) return;
    if (file.size === 0) setStep({ at: 'choose', wrong: 'emptyFile' });
    else if (file.size > VOICE_PACK_RULES.maxBytes) setStep({ at: 'choose', wrong: 'tooBig' });
    else begin(file, null);
  };

  const choosing = step.at === 'choose' || step.at === 'refused' || failed !== null;
  const [title, words] = step.at === 'refused' ? (REFUSED[step.code] ?? REFUSED_ELSE) : [];
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent title={text('uploadTitle')} description={text('uploadText', max)}>
        <input
          ref={picker}
          type="file"
          hidden
          tabIndex={-1}
          accept=".tar,application/x-tar"
          aria-label={text('choose')}
          data-testid="pack-file"
          onChange={(event) => {
            const file = event.target.files?.[0];
            // The same file can be chosen again.
            event.target.value = '';
            pick(file);
          }}
        />
        {step.at === 'choose' && (
          // biome-ignore lint/a11y/noStaticElementInteractions: the button in it does the same.
          <div
            data-testid="pack-drop"
            onDragOver={(event) => {
              event.preventDefault();
            }}
            onDrop={(event) => {
              event.preventDefault();
              pick(event.dataTransfer.files[0]);
            }}
            className="flex flex-col items-center gap-2 rounded-control border-2 border-dashed border-border-strong p-6 text-center text-data"
          >
            <Icon name="upload" size="md" />
            <b className="font-semibold">{text('dropHere')}</b>
            <span className="text-caption text-text-muted">{text('or')}</span>
            <Button variant="secondary" onClick={() => picker.current?.click()}>
              {text('choose')}
            </Button>
          </div>
        )}
        {step.at === 'choose' && step.wrong !== null && (
          <Callout tone="danger" icon="warning">
            {text(step.wrong, max)}
          </Callout>
        )}
        {step.at === 'sending' && (
          <div role="status" className="flex items-center gap-2 text-data leading-body">
            <Spinner
              label={text('sending', { percent: Math.floor((step.sent / step.file.size) * 100) })}
            />
            <span aria-hidden="true">
              {text('sending', { percent: Math.floor((step.sent / step.file.size) * 100) })}
            </span>
          </div>
        )}
        {step.at === 'lost' && (
          <Callout tone="warning" icon="wifi-slash" title={text('lostTitle')}>
            {text('lostText')}
          </Callout>
        )}
        {title && words && (
          <Callout tone="danger" icon="warning" title={text(title)}>
            {text(words)}
          </Callout>
        )}
        {step.at === 'checking' && !failed && (
          <div role="status" className="flex flex-col gap-2 text-data leading-body">
            {checked && <Done>{text('sent', { size: megabytes(checked.bytes) })}</Done>}
            <span className="flex items-start gap-2">
              <Spinner label={text('stateChecking')} />
              <span className="min-w-0">{text('checking')}</span>
            </span>
            <span className="text-caption text-text-muted">{text('checkingNote')}</span>
          </div>
        )}
        {failed && (
          <>
            <Callout
              tone="danger"
              icon="warning"
              title={text('failedCheckTitle', { count: failed.checks.length })}
            >
              {text('failedCheckText')}
            </Callout>
            <Problems checks={failed.checks} />
          </>
        )}
        <DialogActions>
          <Button variant="secondary" onClick={onClose}>
            {text(step.at === 'sending' ? 'stopUpload' : 'close')}
          </Button>
          {step.at === 'lost' && (
            <Button
              variant="primary"
              onClick={() => {
                begin(step.file, step.from);
              }}
            >
              {text('resume')}
            </Button>
          )}
          {choosing && step.at !== 'choose' && (
            <Button variant="primary" onClick={() => picker.current?.click()}>
              {text('chooseOther')}
            </Button>
          )}
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
