// One section of «عباراتي» at a time (slice A-07-11; `A07Phrases`): the tabs with their counts, the
// form of a new phrase, the doctor's own list, the platform's. Every change shows at once and is
// read again from the server after; a refusal says so and shows what the server holds.
import {
  Button,
  Callout,
  CountBadge,
  EmptyState,
  foldArabic,
  Input,
  SegmentedControl,
  Tab,
  TabList,
  TabPanel,
  Tabs,
} from '@shifa/ui';
import { useState } from 'react';
import type { PhraseBook, PhraseSection } from '../data.ts';
import { Panel } from '../panel.tsx';
import { sectionTitle, useClinicalText } from '../text.ts';
import { PhraseForm } from './phrase-form.tsx';
import { PhraseRow, PlatformRow } from './phrase-rows.tsx';
import { usePhraseWrites } from './use-phrase-writes.ts';

type Order = 'mine' | 'used';

export function PhraseSections({
  tenantId,
  book,
  online,
  adding,
  onAdding,
}: {
  tenantId: string;
  book: PhraseBook;
  online: boolean;
  adding: boolean;
  onAdding: (adding: boolean) => void;
}) {
  const text = useClinicalText();
  const [open, setOpen] = useState(book.sections[0]?.linkId ?? '');
  return (
    <Tabs value={open} onValueChange={setOpen}>
      <TabList aria-label={text('phrasesSections')}>
        {book.sections.map((s) => (
          <Tab key={s.linkId} value={s.linkId}>
            {sectionTitle(text, s.linkId)}
            <CountBadge
              tone="neutral"
              count={s.count}
              label={text('phraseCount', { count: s.count })}
            />
          </Tab>
        ))}
      </TabList>
      {book.sections.map((s) => (
        <TabPanel key={s.linkId} value={s.linkId}>
          <div className="flex flex-col gap-5">
            {adding && (
              <Panel title={text('phraseNew')} caption={text('phraseNewText')}>
                <PhraseForm
                  tenantId={tenantId}
                  book={book}
                  start={{ linkId: s.linkId, label: '', text: '' }}
                  onClose={() => {
                    onAdding(false);
                  }}
                />
              </Panel>
            )}
            <Mine
              tenantId={tenantId}
              book={book}
              section={s}
              online={online}
              onAdd={() => {
                onAdding(true);
              }}
            />
            <Platform tenantId={tenantId} book={book} section={s} online={online} />
          </div>
        </TabPanel>
      ))}
    </Tabs>
  );
}

function Mine({
  tenantId,
  book,
  section,
  online,
  onAdd,
}: {
  tenantId: string;
  book: PhraseBook;
  section: PhraseSection;
  online: boolean;
  onAdd: () => void;
}) {
  const text = useClinicalText();
  const writes = usePhraseWrites(tenantId);
  const [order, setOrder] = useState<Order>('mine');
  const [term, setTerm] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const name = sectionTitle(text, section.linkId);
  const { mine, limit } = section;
  const asked = foldArabic(term.trim());
  const sorted = order === 'mine' ? mine : [...mine].sort((a, b) => b.useCount - a.useCount);
  const shown = sorted.filter(
    (p) => asked === '' || foldArabic(`${p.label ?? ''} ${p.text}`).includes(asked),
  );
  // Only the whole list in the doctor's own order can be moved in.
  const movable = online && order === 'mine' && asked === '';
  const ids = mine.map((p) => p.id);
  const move = (index: number, by: 1 | -1) => {
    const next = [...ids];
    const [id] = next.splice(index, 1);
    if (id === undefined) return;
    next.splice(index + by, 0, id);
    writes.order(section.linkId, next);
  };

  return (
    <Panel
      data-testid="phrases-mine"
      title={text('phraseMine', { section: name, count: mine.length })}
      {...(mine.length === 0
        ? {}
        : { caption: text(order === 'used' ? 'phraseMineUsedText' : 'phraseMineText') })}
      action={
        mine.length > 1 && (
          <SegmentedControl
            aria-label={text('phraseOrder')}
            value={order}
            onValueChange={(value) => {
              setOrder(value === 'used' ? 'used' : 'mine');
            }}
            items={[
              { value: 'mine', label: text('phraseOrderMine') },
              { value: 'used', label: text('phraseOrderUsed') },
            ]}
          />
        )
      }
    >
      {!online && (
        <Callout tone="warning" icon="wifi-slash" title={text('offlineTitle')}>
          {text('phrasesOffline')}
        </Callout>
      )}
      {mine.length >= limit && (
        <Callout tone="warning" title={text('phraseLimitTitle', { limit })}>
          {text('phraseLimitText')}
        </Callout>
      )}
      {mine.length === 0 ? (
        <EmptyState
          art="jasmine"
          title={text('phraseEmptyTitle', { section: name })}
          description={text('phraseEmptyText')}
          actions={
            <Button variant="primary" disabled={!online} onClick={onAdd}>
              {text('phraseNew')}
            </Button>
          }
        />
      ) : (
        <>
          <Input
            type="search"
            label={text('phraseSearch')}
            placeholder={text('phraseSearchPlaceholder')}
            value={term}
            onValueChange={setTerm}
          />
          {shown.length === 0 ? (
            <EmptyState
              icon="magnifying-glass"
              title={text('phraseSearchNone', { term: term.trim() })}
              description={text('phraseSearchNoneText')}
            />
          ) : (
            <ul className="m-0 flex list-none flex-col p-0">
              {shown.map((phrase) => {
                const index = ids.indexOf(phrase.id);
                return (
                  <li
                    key={phrase.id}
                    className="border-t border-border-default py-3 first:border-t-0"
                  >
                    {editing === phrase.id ? (
                      <PhraseForm
                        tenantId={tenantId}
                        book={book}
                        edited={phrase}
                        start={{
                          linkId: phrase.linkId,
                          label: phrase.label ?? '',
                          text: phrase.text,
                        }}
                        onClose={() => {
                          setEditing(null);
                        }}
                      />
                    ) : (
                      <PhraseRow
                        phrase={phrase}
                        online={online}
                        onUp={
                          movable && index > 0
                            ? () => {
                                move(index, -1);
                              }
                            : null
                        }
                        onDown={
                          movable && index < ids.length - 1
                            ? () => {
                                move(index, 1);
                              }
                            : null
                        }
                        onEdit={() => {
                          setEditing(phrase.id);
                        }}
                        onDelete={() => writes.remove(phrase)}
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </Panel>
  );
}

function Platform({
  tenantId,
  book,
  section,
  online,
}: {
  tenantId: string;
  book: PhraseBook;
  section: PhraseSection;
  online: boolean;
}) {
  const text = useClinicalText();
  const writes = usePhraseWrites(tenantId);
  if (book.listVersion === null || section.platform.length === 0) return null;
  const name = sectionTitle(text, section.linkId);
  return (
    <Panel
      data-testid="phrases-platform"
      title={text('platformPhrases', { section: name })}
      caption={text('platformPhrasesText', { version: book.listVersion })}
    >
      <ul className="m-0 flex list-none flex-col p-0">
        {section.platform.map((phrase) => (
          <li key={phrase.id} className="border-t border-border-default py-3 first:border-t-0">
            <PlatformRow
              phrase={phrase}
              online={online}
              onHidden={(hidden) => writes.hide(phrase, hidden, name)}
            />
          </li>
        ))}
      </ul>
    </Panel>
  );
}
