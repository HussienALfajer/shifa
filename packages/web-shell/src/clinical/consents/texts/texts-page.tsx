// «نصوص الموافقات» at `/settings/consent-texts` (slice B-02-10; spec B-02c criteria 2, 3; design/screens/
// dental-plans/texts, texts-ready, texts-edit, texts-versions): which text each kind of consent has here,
// written by the owner or a dentist, read by who reads the record. `?kind=` opens the text a consent was
// waiting for.
import { Badge, Button, Callout, Card, EmptyState, SkeletonGroup, SkeletonText } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import { AppFrame } from '../../../account/app-frame.tsx';
import { useSignedIn } from '../../../account/data.ts';
import { DEFAULT_ZONE, useOnline } from '../../../appointments/book/use-booking.ts';
import { holds } from '../../../patients/data.ts';
import { RecordDenied } from '../../chart/data.ts';
import { Line, ROW, ROWS } from '../../plans/ask.tsx';
import { usePlansText } from '../../plans/words.ts';
import { PageDenied, PageHead } from '../../printing/page-parts.tsx';
import {
  type ConsentTexts,
  consentTextsKey,
  currentOf,
  type KindTexts,
  useConsentTexts,
} from '../data.ts';
import { type ConsentKind, KINDS, useConsentsText } from '../text.ts';
import { TextEditor } from './editor.tsx';
import { TextReading, TextVersions } from './versions.tsx';

interface Open {
  readonly kind: ConsentKind;
  readonly does: 'edit' | 'versions' | 'shifa';
}

export const opensConsentTexts = (session: Parameters<typeof holds>[0]): boolean =>
  holds(session, 'clinical.setup.manage') || holds(session, 'clinical.notes.view');

export function ConsentTextsPage() {
  const text = useConsentsText();
  const plans = usePlansText();
  const session = useSignedIn();
  const online = useOnline();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const tenantId = session?.tenantId ?? '';
  const opens = opensConsentTexts(session);
  const read = useConsentTexts(tenantId, opens);
  const search: Record<string, unknown> = useSearch({ strict: false });
  const asked = KINDS.find((k) => k === search['kind']) ?? null;
  const [open, setOpen] = useState<Open | null>(
    asked === null ? null : { kind: asked, does: 'edit' },
  );
  const [said, setSaid] = useState<{ readonly words: string; readonly good: boolean } | null>(null);
  if (!session) return null;
  const { data } = read;
  const wordOf = (kind: ConsentKind) => plans(`consent_${kind}`);
  const close = () => {
    setOpen(null);
    // The address asked for it once.
    if (asked !== null) void navigate({ to: '.', search: {}, replace: true, ignoreBlocker: true });
  };
  const put = (now: KindTexts) => {
    queryClient.setQueryData<ConsentTexts>(consentTextsKey(tenantId), (old) =>
      old === undefined
        ? old
        : { ...old, kinds: old.kinds.map((k) => (k.kind === now.kind ? now : k)) },
    );
  };
  const failed = (
    <Card className="p-(--shifa-card-padding)">
      <EmptyState
        icon="warning"
        headingLevel={2}
        title={text('textsFailed')}
        description={text('textsFailedText')}
        actions={
          <Button variant="primary" onClick={() => void read.refetch()}>
            {text('retry')}
          </Button>
        }
      />
    </Card>
  );
  const loading = (
    <Card className="p-(--shifa-card-padding)">
      <SkeletonGroup label={text('textsLoading')}>
        <SkeletonText lines={8} />
      </SkeletonGroup>
    </Card>
  );
  const row = (of: KindTexts, mayWrite: boolean) => {
    const own = currentOf(of);
    const name = wordOf(of.kind);
    const act = (does: Open['does'], word: string, ghost = false) => (
      <Button
        size="sm"
        variant={ghost ? 'ghost' : 'secondary'}
        aria-label={`${word}: ${name}`}
        disabled={does === 'edit' && !online}
        onClick={() => {
          setSaid(null);
          setOpen({ kind: of.kind, does });
        }}
      >
        {word}
      </Button>
    );
    return (
      <li key={of.kind} data-testid={`consent-text-${of.kind}`} className={ROW}>
        <div className="flex min-w-0 flex-1 basis-(--shifa-width-60) flex-col items-start gap-1">
          <b className="text-body leading-heading font-semibold">{name}</b>
          <span className="flex flex-wrap gap-2">
            {own ? (
              <Badge tone="success">{text('textsClinic', { version: String(own.version) })}</Badge>
            ) : of.shifa ? (
              <Badge tone="info">{text('textsShifa')}</Badge>
            ) : (
              <Badge tone="warning">{text('textsNone')}</Badge>
            )}
            {own === null && of.versions.length > 0 && <Badge>{text('textsArchived')}</Badge>}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {own === null && of.shifa && act('shifa', text('textsRead'), true)}
          {of.versions.length > 0 && act('versions', text('textsVersions'), true)}
          {mayWrite && act('edit', text(own ? 'textsEdit' : 'textsWrite'))}
        </div>
      </li>
    );
  };
  const dialog = ({ kinds, mayWrite }: ConsentTexts): ReactNode => {
    const of = kinds.find((k) => k.kind === open?.kind);
    if (open === null || of === undefined) return null;
    const name = wordOf(of.kind);
    if (open.does === 'shifa')
      return (
        of.shifa && (
          <TextReading
            title={text('shifaTitle', { kind: name })}
            about={text('shifaVersion', { version: of.shifa.version })}
            words={of.shifa}
            text={text}
            onClose={close}
          />
        )
      );
    if (open.does === 'versions')
      return (
        <TextVersions
          {...{ of, name, text, zone: DEFAULT_ZONE, writes: mayWrite && online, onClose: close }}
          onPutAway={(now) => {
            put(now);
            setSaid({ words: text('textsPutAway', { kind: name }), good: true });
            close();
          }}
          onStale={() => {
            close();
            setSaid({ words: text('textsStale'), good: false });
            void read.refetch();
          }}
        />
      );
    return (
      mayWrite && (
        <TextEditor
          {...{ of, name, text, online, onClose: close }}
          onSaved={(now, version) => {
            put(now);
            setSaid({
              words: text('textsSaved', { kind: name, version: String(version) }),
              good: true,
            });
            close();
          }}
        />
      )
    );
  };
  const body = (): ReactNode => {
    if (!opens || read.error instanceof RecordDenied)
      return <PageDenied title={text('textsDenied')} text={text('textsDeniedText')} />;
    if (data === undefined) return read.isError && !read.isFetching ? failed : loading;
    const { kinds, mayWrite } = data;
    return (
      <>
        {kinds.every((k) => k.shifa === null) && (
          <Callout tone="info" title={text('textsHiddenTitle')}>
            {text('textsHiddenText')}
          </Callout>
        )}
        {mayWrite && !online && (
          <Callout tone="warning" icon="wifi-slash">
            {text('textsOffline')}
          </Callout>
        )}
        {!mayWrite && <Callout tone="info">{text('textsReadOnly')}</Callout>}
        {said !== null && (
          <div role="status">
            {said.good ? (
              <Line icon="check" good>
                {said.words}
              </Line>
            ) : (
              <Callout tone="warning">{said.words}</Callout>
            )}
          </div>
        )}
        <Card className="px-(--shifa-card-padding) py-2">
          <ul className={ROWS}>
            {KINDS.flatMap((kind) => {
              const of = kinds.find((k) => k.kind === kind);
              return of ? [row(of, mayWrite)] : [];
            })}
          </ul>
        </Card>
        {dialog(data)}
      </>
    );
  };
  return (
    <AppFrame current="settings" title="" description="">
      <PageHead
        from={
          <Link key="settings" to="/settings">
            {text('textsFrom')}
          </Link>
        }
        title={text('textsTitle')}
        text={text('textsAbout')}
      />
      {body()}
    </AppFrame>
  );
}
