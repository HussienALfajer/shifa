// «الموافقات» (slice B-02-10; design/screens/dental-plans/consents): the treatments that need a consent and
// how each stands, those begun and not signed, and what was signed, refused or taken back before.
import { Badge, Button, Callout, EmptyState, SkeletonGroup, SkeletonText } from '@shifa/ui';
import type { ReactNode } from 'react';
import { Box } from '../charging/box.tsx';
import { Line, ROW, ROWS } from '../plans/ask.tsx';
import { SaidCallout } from '../plans/said.tsx';
import type { ConsentsPlace } from './consents.tsx';
import type { Consent, ConsentNeed } from './data.ts';
import { needKey } from './new-dialog.tsx';
import {
  consentStanding,
  isDraft,
  isSame,
  needStanding,
  type Standing,
  treatmentsWords,
  treatmentWords,
} from './words.ts';

function Row({
  name,
  standing: { tone, words },
  under,
  act,
}: {
  name: string;
  standing: Standing;
  under?: string | undefined;
  act: ReactNode;
}) {
  return (
    <li data-testid="consent-row" className={ROW}>
      <div className="flex min-w-0 flex-1 basis-(--shifa-width-24) flex-col items-start gap-1">
        <b className="min-w-0 text-body leading-heading font-semibold break-words">{name}</b>
        <Badge tone={tone}>{words}</Badge>
        {under !== undefined && (
          <small className="text-caption leading-body text-text-muted">{under}</small>
        )}
      </div>
      {act}
    </li>
  );
}

export function ConsentsCard({ place }: { place: ConsentsPlace }) {
  const { read, words, online, told, open, refetch } = place;
  const { text, plans } = words;
  const { data } = read;
  if (place.isDenied) return null;
  if (data === undefined)
    return (
      <Box title={text('listTitle')} level={3} data-testid="consents">
        {read.isError && !read.isFetching ? (
          <Callout
            tone="danger"
            title={text('listFailed')}
            action={
              <Button size="sm" onClick={() => void refetch()}>
                {text('retry')}
              </Button>
            }
          >
            {text('listFailedText')}
          </Callout>
        ) : (
          <SkeletonGroup label={text('listLoading')}>
            <SkeletonText lines={4} />
          </SkeletonGroup>
        )}
      </Box>
    );

  const { needs, consents, mayStart } = data;
  const drafts = consents.filter(isDraft);
  const draftOf = (need: ConsentNeed) => drafts.find((d) => d.items.some((i) => isSame(i, need)));
  // One whose treatment was signed for meanwhile stands by itself: its row shows what was signed.
  const matched = new Set(
    needs.flatMap((n) => (n.word === 'signed' ? [] : (draftOf(n)?.id ?? []))),
  );
  const live = new Set(
    needs.flatMap((n) => (n.word === 'signed' && n.consentId ? [n.consentId] : [])),
  );
  const loose = drafts.filter((d) => !matched.has(d.id));
  const others = consents.filter((c) => !isDraft(c) && !live.has(c.id));

  const button = (
    word: 'open' | 'signNow' | 'newTitle' | 'goOnDraft',
    what: string,
    go: () => void,
  ) => (
    <Button size="sm" aria-label={`${text(word)}: ${what}`} disabled={!online} onClick={go}>
      {text(word)}
    </Button>
  );
  const needRow = (need: ConsentNeed) => {
    const name = treatmentWords(plans, need);
    const draft = draftOf(need);
    const given = consents.find((c) => c.id === need.consentId);
    const startNew = () => {
      open({ kind: 'new', picked: [needKey(need)] });
    };
    if (need.word === 'signed' && given !== undefined)
      return (
        <Row
          key={needKey(need)}
          name={name}
          standing={needStanding(text, need, given)}
          act={button('open', name, () => {
            open({ kind: 'view', id: given.id });
          })}
        />
      );
    if (draft !== undefined)
      return (
        <Row
          key={needKey(need)}
          name={name}
          standing={consentStanding(text, draft)}
          act={
            draft.allowed.length > 0 &&
            button('goOnDraft', name, () => {
              open({ kind: 'draft', consent: draft });
            })
          }
        />
      );
    return (
      <Row
        key={needKey(need)}
        name={name}
        standing={needStanding(text, need, given)}
        act={mayStart && button(need.word === 'none' ? 'signNow' : 'newTitle', name, startNew)}
      />
    );
  };
  const otherRow = (c: Consent) => {
    const name = treatmentsWords(plans, c.items);
    const standing = consentStanding(text, c);
    // Two of one treatment, a refusal and what was signed after it, are told apart in words too.
    const what = `${name}، ${standing.words}`;
    return (
      <Row
        key={c.id}
        name={name}
        standing={standing}
        act={
          isDraft(c)
            ? c.allowed.length > 0 &&
              button('goOnDraft', what, () => {
                open({ kind: 'draft', consent: c });
              })
            : button('open', what, () => {
                open({ kind: 'view', id: c.id });
              })
        }
      />
    );
  };
  const part = (title: string | null, rows: ReactNode[]) =>
    rows.length > 0 && (
      <section className="flex min-w-0 flex-col gap-1">
        {title !== null && (
          <h4 className="m-0 text-data leading-heading font-semibold text-text-muted">{title}</h4>
        )}
        <ul className={ROWS}>{rows}</ul>
      </section>
    );
  const isOnly = loose.length + others.length === 0;
  return (
    <Box
      title={text('listTitle')}
      level={3}
      data-testid="consents"
      end={
        mayStart && (
          <Button
            size="sm"
            variant="primary"
            startIcon="plus"
            disabled={!online}
            onClick={() => {
              open({ kind: 'new', picked: [] });
            }}
          >
            {text('listNew')}
          </Button>
        )
      }
    >
      {!online && (
        <Callout tone="warning" icon="wifi-slash" title={text('listOldTitle')}>
          {text('listOldText')}
        </Callout>
      )}
      {read.isError && !read.isFetching && online && (
        <Callout
          tone="danger"
          title={text('listFailed')}
          action={
            <Button size="sm" onClick={() => void refetch()}>
              {text('retry')}
            </Button>
          }
        >
          {text('listFailedText')}
        </Callout>
      )}
      {told !== null && (
        <div role="status">
          {told.kind === 'did' ? (
            <Line icon="check" good>
              {told.words}
            </Line>
          ) : (
            <SaidCallout said={told.said} />
          )}
        </div>
      )}
      {needs.length === 0 && isOnly && (
        <EmptyState headingLevel={4} icon="file-text" title={text('listEmpty')} />
      )}
      {part(isOnly ? null : text('listNeeds'), needs.map(needRow))}
      {part(text('listDrafts'), loose.map(otherRow))}
      {part(text('listOthers'), others.map(otherRow))}
    </Box>
  );
}
