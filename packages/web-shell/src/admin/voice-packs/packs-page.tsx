// «حزم الصوت» at `/voice-packs` of admin web (slice A-10-05; drawing `A10VoicePacks`, approved 2026-12-24;
// spec A-10 criteria 8–11, 34, 35, 43–45): the versions of the sounds every clinic calls with, one
// uploaded and checked, heard clip by clip by a person, published, stopped in part or returned to.
// Platform data: no clinic and no patient.
import { VOICE_NUMBERS } from '@shifa/contracts';
import {
  Button,
  Callout,
  Card,
  EmptyState,
  SkeletonGroup,
  SkeletonText,
  useToast,
} from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import { useShell } from '../../providers.tsx';
import { AdminFrame } from '../admin-frame.tsx';
import {
  type PackClip,
  type PacksText,
  packListKey,
  packsKey,
  packWrites,
  usePacksText,
  useVoicePacks,
  type VoicePack,
} from './data.ts';
import { AskDialog } from './dialogs.tsx';
import { ListenCard } from './listen-card.tsx';
import { UploadDialog } from './upload-dialog.tsx';
import { holdMark } from './use-review.ts';
import { VersionsCard } from './versions-card.tsx';
import { clipName } from './words.ts';

/** The listener's name as last written in this session, in memory only (criterion 35). */
let written = { sessionId: '', name: '' };

type Open =
  | { kind: 'upload' }
  | { kind: 'publish' | 'restore'; pack: VoicePack }
  | { kind: 'stop'; pack: VoicePack; clip: PackClip }
  | null;

const Room = ({ children }: { children: ReactNode }) => (
  <Card className="p-(--shifa-card-padding)">{children}</Card>
);

function publishAsked(text: PacksText, pack: VoicePack): string {
  const above = pack.progress.find((g) => g.group === 'high')?.approved ?? 0;
  const { reviewedFirst, last } = VOICE_NUMBERS;
  return above === 0
    ? text('publishTextNone', { from: reviewedFirst + 1, to: last })
    : text('publishText', { high: text('clips', { count: above }) });
}

export function VoicePacksPage() {
  const text = usePacksText();
  const toast = useToast();
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const sessionId = useSignedIn()?.sessionId ?? '';
  const read = useVoicePacks();
  const writes = packWrites(shell.api);
  const [open, setOpen] = useState<Open>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [reviewer, setReviewer] = useState(written.sessionId === sessionId ? written.name : '');

  const packs = read.data ?? [];
  const reviewable = packs.filter((p) => p.allowed.includes('review'));
  const pack = reviewable.find((p) => p.id === chosen) ?? reviewable[0] ?? null;
  const close = () => {
    setOpen(null);
  };
  const reread = () => void queryClient.invalidateQueries({ queryKey: packsKey });
  const overtaken = () => {
    close();
    reread();
    toast.show({ title: text('overtaken'), type: 'warning' });
  };
  const done = (title: string, description: string) => {
    close();
    reread();
    toast.show({ title, description, type: 'success' });
  };

  let body: ReactNode;
  if (read.data === undefined)
    body = read.isError ? (
      <Room>
        <EmptyState
          icon="warning"
          headingLevel={2}
          title={text('failedTitle')}
          description={text('failedText')}
          actions={
            <Button variant="primary" onClick={() => void read.refetch()}>
              {text('retry')}
            </Button>
          }
        />
      </Room>
    ) : (
      <Room>
        <SkeletonGroup label={text('loading')}>
          <SkeletonText lines={6} />
        </SkeletonGroup>
      </Room>
    );
  else if (packs.length === 0)
    body = (
      <Room>
        <EmptyState
          art="star"
          headingLevel={2}
          title={text('noneTitle')}
          description={text('noneText')}
        />
      </Room>
    );
  else
    body = (
      <>
        {read.isRefetchError && (
          <Callout
            tone="danger"
            action={
              <Button variant="secondary" size="sm" onClick={reread}>
                {text('retry')}
              </Button>
            }
          >
            {text('refreshFailed')}
          </Callout>
        )}
        <VersionsCard
          packs={packs}
          openId={pack?.id ?? null}
          onOpen={(next) => {
            setChosen(next.id);
          }}
          onRestore={(old) => {
            setOpen({ kind: 'restore', pack: old });
          }}
        />
        {pack && (
          <ListenCard
            key={pack.id}
            pack={pack}
            earlier={packs.some((p) => p.id !== pack.id && p.publishedAt !== null)}
            liveElsewhere={packs.some((p) => p.id !== pack.id && p.state === 'published')}
            reviewer={reviewer}
            onReviewer={(name) => {
              written = { sessionId, name };
              setReviewer(name);
            }}
            onPublish={() => {
              setOpen({ kind: 'publish', pack });
            }}
            onStop={(clip) => {
              setOpen({ kind: 'stop', pack, clip });
            }}
            onOvertaken={reread}
          />
        )}
      </>
    );

  return (
    <AdminFrame
      title={text('title')}
      description={text('text')}
      actions={
        read.data && (
          <Button
            variant="secondary"
            startIcon="upload"
            onClick={() => {
              setOpen({ kind: 'upload' });
            }}
          >
            {text('upload')}
          </Button>
        )
      }
    >
      <div className="flex flex-col gap-5">{body}</div>
      {open?.kind === 'upload' && (
        <UploadDialog
          packs={packs}
          onReread={async () => (await read.refetch()).data ?? []}
          onSent={(sent) => {
            // Read again by itself until the machine has listened to it.
            queryClient.setQueryData<VoicePack[]>(packListKey, (held = []) => [
              sent,
              ...held.filter((p) => p.id !== sent.id),
            ]);
          }}
          onAccepted={(accepted) => {
            setChosen(accepted.id);
            done(text('accepted', { version: accepted.version }), text('acceptedText'));
          }}
          onClose={close}
        />
      )}
      {open?.kind === 'publish' && (
        <AskDialog
          title={text('publishTitle', { version: open.pack.version })}
          description={publishAsked(text, open.pack)}
          action={text('publishDo')}
          ask={() => writes.publish(open.pack)}
          onDone={() => {
            done(text('published', { version: open.pack.version }), text('publishedText'));
          }}
          onOvertaken={overtaken}
          onClose={close}
        />
      )}
      {open?.kind === 'restore' && (
        <AskDialog
          title={text('restoreTitle', { version: open.pack.version })}
          description={text('restoreText')}
          action={text('restore')}
          ask={() => writes.restore(open.pack)}
          onDone={() => {
            done(text('restored', { version: open.pack.version }), text('restoredText'));
          }}
          onOvertaken={overtaken}
          onClose={close}
        />
      )}
      {open?.kind === 'stop' && (
        <AskDialog
          danger
          title={text('stopTitle', { name: clipName(text, open.clip) })}
          description={text('stopText')}
          action={text('stopDo')}
          ask={() =>
            writes.mark(open.pack.id, open.clip, {
              verdict: 'wrong',
              playedToEnd: false,
              reviewer: reviewer.trim(),
            })
          }
          onDone={(marked) => {
            void holdMark(queryClient, open.clip.mark, marked);
            done(text('stopped', { name: clipName(text, open.clip) }), text('stoppedText'));
          }}
          onOvertaken={overtaken}
          onClose={close}
        />
      )}
    </AdminFrame>
  );
}
