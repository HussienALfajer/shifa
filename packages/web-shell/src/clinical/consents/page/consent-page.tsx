// What the patient holds, at `/consent` (slice B-02-10; design/screens/dental-plans/page, page-left,
// page-thanks, page-locked; spec B-02c criterion 6): the text alone, large, until a member takes the device
// back with their password. The server locked the session, so no other address and no other tab shows
// anything of the clinic; the tabs beside this one say where the device is.
import { toothName } from '@shifa/mouth';
import { Button, Icon, type IconName, SkeletonGroup, SkeletonText } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useSignedIn } from '../../../account/data.ts';
import { useShell } from '../../../providers.tsx';
import { areaWord, sayOf, useDentalText } from '../../teeth/text.ts';
import { askWhoHolds, isHandedHere } from '../lock.ts';
import { ConsentReading } from '../reading.tsx';
import { type ConsentsText, useConsentsText } from '../text.ts';
import { NotLocked, type PageContent, type PatientPage, usePatientPage } from './data.ts';
import { type ReadAgain, Signing } from './signing.tsx';
import { StaffDialog } from './staff.tsx';

function Sheet({ children, foot }: { children: ReactNode; foot?: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col bg-bg-surface px-4 py-5 font-ui text-text-default sm:px-8 lg:px-12">
      <div className="mx-auto flex w-full max-w-2xl grow flex-col gap-5">
        {children}
        {foot && <div className="mt-auto">{foot}</div>}
      </div>
    </main>
  );
}

/** One thing said in the middle of the page. */
function Told({
  icon,
  title,
  about,
  children,
}: {
  icon: IconName;
  title: string;
  about: string;
  children?: ReactNode;
}) {
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    head.current?.focus();
  }, []);
  return (
    <div role="status" className="flex grow flex-col items-center justify-center gap-4 text-center">
      <Icon name={icon} className="size-(--shifa-size-avatar-lg) text-brand-primary" />
      <h1
        ref={head}
        tabIndex={-1}
        className="m-0 text-heading-lg leading-heading font-bold outline-none"
      >
        {title}
      </h1>
      <p className="m-0 text-heading-sm leading-reading">{about}</p>
      {children}
    </div>
  );
}

/** The patient, and each treatment with its place in words, as the clinic recorded them. */
function Who({
  content: { patientName, items },
  text,
}: {
  content: PageContent;
  text: ConsentsText;
}) {
  const dental = useDentalText();
  return (
    <div className="flex flex-col rounded-surface bg-bg-surface-raised px-4 py-3">
      <b>{patientName}</b>
      {items.map(({ name, teeth, area }, at) => {
        const [only] = teeth;
        const place =
          area !== null
            ? areaWord(dental, area)
            : teeth.length > 1
              ? text('pageTeeth', { numbers: teeth.join('، ') })
              : only === undefined
                ? null
                : text('pageTooth', {
                    number: String(only),
                    place: toothName(sayOf(dental), only),
                  });
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: the treatments of one consent never change
          <span key={at}>{place === null ? name : `${name} · ${place}`}</span>
        );
      })}
    </div>
  );
}

export function ConsentPage() {
  const session = useSignedIn();
  const [isHere] = useState(() => session !== undefined && isHandedHere(session.sessionId));
  const text = useConsentsText();
  const [asksStaff, setAsksStaff] = useState(false);
  if (session === undefined) return null;
  if (isHere) return <Reading sessionId={session.sessionId} />;
  return (
    <Sheet>
      <Told icon="file-text" title={text('pageLockedTitle')} about={text('pageLockedText')}>
        <Button
          size="lg"
          onClick={() => {
            setAsksStaff(true);
          }}
        >
          {text('pageLockedBack')}
        </Button>
      </Told>
      {asksStaff && (
        <StaffDialog
          member={null}
          kept="unknown"
          isReading={false}
          onClose={() => {
            setAsksStaff(false);
          }}
          text={text}
        />
      )}
    </Sheet>
  );
}

function Reading({ sessionId }: { sessionId: string }) {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const text = useConsentsText();
  const read = usePatientPage(sessionId, true);
  const page = read.data;
  /** What happened in this tab since the page was read. */
  const [end, setEnd] = useState<'signed' | 'left' | 'reading' | null>(null);
  const [asksStaff, setAsksStaff] = useState(false);
  const [isUnsure, setIsUnsure] = useState(false);
  const isOpenAgain = read.error instanceof NotLocked;
  useEffect(() => {
    if (isOpenAgain) void askWhoHolds(shell, queryClient);
  }, [isOpenAgain, shell, queryClient]);

  const now = end ?? (page === undefined ? null : startOf(page));
  const isSigned = now === 'signed';
  const content = page?.content ?? null;
  const isReading = !isSigned && now !== 'left' && content !== null;
  const readAgain = async (): Promise<ReadAgain> => {
    const { data, isError } = await read.refetch();
    if (isError || data === undefined) return 'lost';
    if (data.state !== 'signed') return 'open';
    setEnd('signed');
    return 'signed';
  };
  const leave = () => {
    setEnd('left');
    window.scrollTo({ top: 0 });
    // Only so that a reload shows the same: the consent is still to be signed either way.
    void shell.api.POST('/consent-page/leave').catch(() => undefined);
  };
  const body = () => {
    if (isSigned)
      return (
        <Told icon="check-circle" title={text('pageThanksTitle')} about={text('pageThanksText')} />
      );
    if (page === undefined) {
      if (read.isError && !isOpenAgain && !read.isFetching)
        return (
          <Told icon="wifi-slash" title={text('pageLostTitle')} about={text('pageLostText')}>
            <Button size="lg" onClick={() => void read.refetch()}>
              {text('pageTryAgain')}
            </Button>
          </Told>
        );
      return (
        <SkeletonGroup label={text('pageLoading')} className="flex flex-col gap-6">
          <SkeletonText lines={2} />
          <SkeletonText lines={6} />
        </SkeletonGroup>
      );
    }
    if (content === null)
      return (
        <Told icon="file-text" title={text('pageNothingTitle')} about={text('pageNothingText')} />
      );
    if (now === 'left')
      return (
        <Told icon="file-text" title={text('pageLeftTitle')} about={text('pageLeftText')}>
          <Button
            size="lg"
            onClick={() => {
              setEnd('reading');
            }}
          >
            {text('pageBackToText')}
          </Button>
        </Told>
      );
    return (
      <>
        <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border-default pb-3 text-heading-sm">
          <span className="flex min-w-0 items-center gap-3">
            {page.logo !== null && (
              <img
                src={page.logo}
                alt={text('pageLogo')}
                className="max-h-12 max-w-(--shifa-width-37-5)"
              />
            )}
            <b>{page.clinicName}</b>
          </span>
          <span className="text-text-muted">{content.dentistName}</span>
        </header>
        <ConsentReading
          words={content.text}
          who={<Who content={content} text={text} />}
          line={
            content.line === null ? null : { dentist: content.dentistName, words: content.line }
          }
          text={text}
        />
        <Signing
          content={content}
          onSigned={() => {
            setEnd('signed');
            window.scrollTo({ top: 0 });
          }}
          onLeave={leave}
          onUnsure={setIsUnsure}
          readAgain={readAgain}
          text={text}
        />
      </>
    );
  };
  return (
    <Sheet
      foot={
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setAsksStaff(true);
          }}
        >
          {text('staff')}
        </Button>
      }
    >
      {body()}
      {asksStaff && (
        <StaffDialog
          member={page?.memberName ?? null}
          kept={isSigned ? 'signed' : isUnsure ? 'unsure' : 'unsigned'}
          isReading={isReading}
          onClose={() => {
            setAsksStaff(false);
          }}
          text={text}
        />
      )}
    </Sheet>
  );
}

const startOf = ({ state }: PatientPage): 'signed' | 'left' | 'reading' =>
  state === 'with_patient' ? 'reading' : state;
