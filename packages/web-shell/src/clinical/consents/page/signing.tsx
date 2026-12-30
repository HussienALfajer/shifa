// The end of the page a patient reads (slice B-02-10; design/screens/dental-plans/page-sign, page-guardian,
// page-unable, page-offline; spec B-02c criterion 7 and «The network drops while signing»): the statement,
// who signs, and the box. Nothing is sent before the text was read to its end. After a lost answer the
// strokes are cleared, and what the server kept is asked before anything is said of it.
import { Button, Callout, Checkbox, SignPad, type SignPadStroke } from '@shifa/ui';
import { useEffect, useRef, useState } from 'react';
import { useOnline } from '../../../appointments/book/use-booking.ts';
import { useWrite } from '../../../patient-app/use-write.ts';
import { useShell } from '../../../providers.tsx';
import { Line } from '../../plans/ask.tsx';
import { isInked, strokesOf } from '../../plans/ink.ts';
import { isNamed, NOBODY, type Signer, SignerFields, type SignsAs, signerOf } from '../signer.tsx';
import type { ConsentsText } from '../text.ts';
import type { PageContent } from './data.ts';

/** `unsure`: sent, and nothing came back. */
type Trouble = 'unsure' | 'notKept' | 'busy' | null;
/** What the page says once it was read again. */
export type ReadAgain = 'signed' | 'open' | 'lost';

export function Signing({
  content,
  onSigned,
  onLeave,
  readAgain,
  text,
}: {
  content: PageContent;
  onSigned: () => void;
  onLeave: () => void;
  readAgain: () => Promise<ReadAgain>;
  text: ConsentsText;
}) {
  const { shell } = useShell();
  const online = useOnline();
  const { busy, send } = useWrite();
  const end = useRef<HTMLDivElement>(null);
  const [isRead, setIsRead] = useState(false);
  const [isMinor, setIsMinor] = useState(content.minor);
  const [cannot, setCannot] = useState(false);
  const [signer, setSigner] = useState<Signer>(() => ({
    ...NOBODY,
    name: content.minor ? '' : content.patientName,
  }));
  const [ink, setInk] = useState<readonly SignPadStroke[]>([]);
  const [trouble, setTrouble] = useState<Trouble>(null);
  const [isAsking, setIsAsking] = useState(false);

  useEffect(() => {
    const mark = end.current;
    if (mark === null || isRead) return undefined;
    const seen = new IntersectionObserver((all) => {
      if (all.some((e) => e.isIntersecting)) setIsRead(true);
    });
    seen.observe(mark);
    return () => {
      seen.disconnect();
    };
  }, [isRead]);
  // The strokes of a signature that could not be sent are not kept.
  useEffect(() => {
    if (!online) setInk([]);
  }, [online]);

  const ask = async () => {
    setIsAsking(true);
    const now = await readAgain();
    setIsAsking(false);
    if (now === 'open') setTrouble((was) => (was === 'unsure' ? 'notKept' : was));
  };
  // What was sent when the network went is asked once, by itself, when it is back.
  const asks = useRef(ask);
  asks.current = ask;
  const isUnsure = trouble === 'unsure';
  useEffect(() => {
    if (online && isUnsure) void asks.current();
  }, [online, isUnsure]);

  const as: SignsAs = isMinor ? 'guardian' : cannot ? 'other' : 'patient';
  const isReady = isRead && online && isNamed(signer, as) && isInked(ink) && !isUnsure;
  const sign = async () => {
    setTrouble(null);
    const body = { ...signerOf(signer, as), signature: strokesOf(ink) };
    const result = await send('sign', body, (commandId) =>
      shell.api.POST('/consent-page/sign', { body: { ...body, commandId } }),
    );
    if (result.kind === 'ok') {
      onSigned();
      return;
    }
    setInk([]);
    if (result.kind === 'noAnswer') setTrouble('unsure');
    else if (result.code === 'already_signed') onSigned();
    else if (result.status === 429) setTrouble('busy');
    else {
      if (result.reasons.includes('guardian_needed') && as === 'patient') {
        setIsMinor(true);
        setSigner(NOBODY);
      }
      setTrouble('notKept');
      // Taken elsewhere meanwhile, or changed: the page says what there is now.
      await readAgain();
    }
  };
  const isLost = !online || isUnsure;
  return (
    <section className="flex flex-col gap-4 border-t border-border-default pt-5">
      <p className="m-0 text-heading-sm leading-reading font-bold">{content.text.statement}</p>
      {/* The end of what is read: whoever reaches the box below it has passed it. */}
      <div ref={end} />
      {!isMinor && (
        <Checkbox
          checked={cannot}
          onCheckedChange={(on) => {
            setCannot(on);
            setInk([]);
            setSigner({ ...NOBODY, name: on ? '' : content.patientName });
          }}
        >
          {text('pageOther')}
        </Checkbox>
      )}
      <SignerFields
        as={as}
        signer={signer}
        onChange={setSigner}
        labels={{
          name: text(as === 'patient' ? 'pageName' : 'pageSignerName'),
          relation: text('pageKin'),
          whyNot: text('pageWhy'),
        }}
        text={text}
      />
      <SignPad
        label={text('signHere')}
        value={ink}
        onValueChange={(next) => {
          if (!isUnsure) setTrouble(null);
          setInk(next);
        }}
      />
      {isLost ? (
        <Callout
          tone="warning"
          icon="wifi-slash"
          title={text('pageOfflineTitle')}
          action={
            <Button size="sm" loading={isAsking} onClick={() => void ask()}>
              {text('pageTryAgain')}
            </Button>
          }
        >
          {text(isUnsure ? 'pageUnsureText' : 'pageOfflineText')}
        </Callout>
      ) : trouble === 'notKept' ? (
        <Callout tone="danger" title={text('pageNotKeptTitle')}>
          {text('pageNotKeptText')}
        </Callout>
      ) : trouble === 'busy' ? (
        <Callout tone="warning">{text('pageBusy')}</Callout>
      ) : ink.length > 0 && !isInked(ink) ? (
        <p role="status" className="m-0 text-body leading-body text-status-danger-fg">
          {text('signShort')}
        </p>
      ) : (
        !isReady && <Line icon="info">{text(isRead ? 'pageSignHint' : 'pageReadFirst')}</Line>
      )}
      <div className="flex flex-wrap gap-3">
        <Button
          variant="primary"
          size="lg"
          disabled={!isReady}
          loading={busy !== null}
          onClick={() => void sign()}
        >
          {text('pageAgree')}
        </Button>
        <Button size="lg" disabled={busy !== null} onClick={onLeave}>
          {text('pageNotNow')}
        </Button>
      </div>
    </section>
  );
}
