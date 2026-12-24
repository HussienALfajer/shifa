// The lists of «قوالبي وباقاتي» but the favourites (slice A-08-07; `A08Templates`; spec A-08 criteria
// 17, 45): one's templates and bundles, changed or deleted here; the colleagues' and Shifa's, used as
// they are or copied. A row says what it holds, how much it is used and what needs a look.

import type { TemplatesKey } from '@shifa/i18n';
import { Button } from '@shifa/ui';
import { useRxText } from '../prescription/text.ts';
import {
  type Editing,
  isGone,
  type Order,
  ordered,
  type PlanBundle,
  type PlatformTemplate,
  type RxTemplate,
} from './model.ts';
import { Row, type RowBadge, Rows } from './rows.tsx';
import { drugsOf } from './section.tsx';
import { partsWords, type TemplateText, usedWords, useTemplateText } from './text.ts';

/** One's own to be deleted. */
export type Own = Extract<Editing, { from: 'own' }>;

interface Tools {
  online: boolean;
  onEdit: (editing: Editing) => void;
  onRemove: (own: Own) => void;
}

function OwnTools({
  own,
  review,
  online,
  onEdit,
  onRemove,
}: Tools & { own: Own; review: boolean }) {
  const text = useTemplateText();
  const { name } = own.item;
  return (
    <>
      <Button
        variant={review ? 'secondary' : 'ghost'}
        size="sm"
        startIcon="pencil"
        aria-label={text(review ? 'reviewOf' : 'editOf', { name })}
        disabled={!online}
        onClick={() => {
          onEdit(own);
        }}
      >
        {text(review ? 'review' : 'edit')}
      </Button>
      <Button
        variant="ghost"
        size="sm"
        startIcon="trash"
        aria-label={text('removeOf', { name })}
        disabled={!online}
        onClick={() => {
          onRemove(own);
        }}
      >
        {text('remove')}
      </Button>
    </>
  );
}

const goneBadge = (text: TemplateText, gone: boolean): RowBadge[] =>
  gone ? [{ label: text('badgeWithdrawn'), tone: 'warning' }] : [];

export function Templates({
  items,
  order,
  ...tools
}: Tools & { items: readonly RxTemplate[]; order: Order }) {
  const text = useTemplateText();
  return (
    <Rows label={text('sectionTemplates')}>
      {ordered(items, order).map((item) => {
        const gone = item.lines.some(isGone);
        return (
          <Row
            key={item.id}
            name={item.name}
            what={drugsOf(item.lines)}
            badges={goneBadge(text, gone)}
            meta={usedWords(text, 'template', item)}
            tools={
              <OwnTools {...tools} own={{ kind: 'template', from: 'own', item }} review={gone} />
            }
          />
        );
      })}
    </Rows>
  );
}

export function Bundles({
  items,
  order,
  ...tools
}: Tools & { items: readonly PlanBundle[]; order: Order }) {
  const text = useTemplateText();
  const rx = useRxText();
  return (
    <Rows label={text('sectionBundles')}>
      {ordered(items, order).map((item) => {
        const gone = item.parts.lines.some(isGone);
        return (
          <Row
            key={item.id}
            name={item.name}
            what={partsWords(text, rx, item.parts)}
            badges={[
              item.shared
                ? { label: text('badgeShared'), tone: 'info' }
                : { label: text('badgeMine'), tone: 'neutral' },
              ...goneBadge(text, gone),
            ]}
            meta={usedWords(text, 'bundle', item)}
            tools={
              <OwnTools {...tools} own={{ kind: 'bundle', from: 'own', item }} review={gone} />
            }
          />
        );
      })}
    </Rows>
  );
}

function CopyTool({
  online,
  name,
  words,
  onCopy,
}: {
  online: boolean;
  name: string;
  words: { label: TemplatesKey; of: TemplatesKey };
  onCopy: () => void;
}) {
  const text = useTemplateText();
  return (
    <Button
      variant="secondary"
      size="sm"
      startIcon="copy"
      aria-label={text(words.of, { name })}
      disabled={!online}
      onClick={onCopy}
    >
      {text(words.label)}
    </Button>
  );
}

export function Shared({
  items,
  online,
  onEdit,
}: Pick<Tools, 'online' | 'onEdit'> & { items: readonly PlanBundle[] }) {
  const text = useTemplateText();
  const rx = useRxText();
  return (
    <Rows label={text('sectionShared')}>
      {items.map((item) => {
        const { name, owner, parts } = item;
        const drugs = drugsOf(parts.lines);
        return (
          <Row
            key={item.id}
            name={name}
            what={[partsWords(text, rx, parts), ...(drugs === '' ? [] : [drugs])].join(' · ')}
            badges={[
              owner.active
                ? { label: owner.name, tone: 'neutral' }
                : { label: text('ownerGone', { name: owner.name }), tone: 'warning' },
              ...goneBadge(text, parts.lines.some(isGone)),
            ]}
            meta={owner.active ? usedWords(text, 'bundle', item) : text('ownerGoneText')}
            tools={
              <CopyTool
                online={online}
                name={name}
                words={{ label: 'copyBundle', of: 'copyBundleOf' }}
                onCopy={() => {
                  onEdit({ kind: 'bundle', from: 'shared', item });
                }}
              />
            }
          />
        );
      })}
    </Rows>
  );
}

export function Platform({
  items,
  version,
  online,
  onEdit,
}: Pick<Tools, 'online' | 'onEdit'> & {
  items: readonly PlatformTemplate[];
  version: string | null;
}) {
  const text = useTemplateText();
  return (
    <Rows label={text('sectionPlatform')}>
      {items.map((item) => (
        <Row
          key={item.id}
          name={item.nameAr}
          what={drugsOf(item.lines.map(({ drug }) => ({ drug, freeText: null })))}
          badges={[
            { label: text('badgeReviewed'), tone: 'success' },
            ...goneBadge(text, item.lines.some(isGone)),
          ]}
          {...(version === null ? {} : { meta: text('platformVersion', { version }) })}
          tools={
            <CopyTool
              online={online}
              name={item.nameAr}
              words={{ label: 'copyTemplate', of: 'copyTemplateOf' }}
              onCopy={() => {
                onEdit({ kind: 'template', from: 'platform', item });
              }}
            />
          }
        />
      ))}
    </Rows>
  );
}
