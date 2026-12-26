// Merge, steps 2–4 (slice A-03-10; `A03Merge` states `compare`, `swap`, `failed`): the two charts
// side by side («يبقى», «يصير مدموجًا») with when and where each was registered and how often it
// was opened, the radio «الملف الباقي» (the older by default, spec gap 10), one choice per
// differing identity field with the kept value chosen (criterion 34), «6 حقول متطابقة», and what
// is joined: the kept chart's empty custom fields filled, treating doctors joined, the family by
// the kept phone (criterion 35).
import {
  Badge,
  Callout,
  Card,
  CardBody,
  cn,
  DescriptionList,
  Radio,
  RadioGroup,
  RecordHeader,
} from '@shifa/ui';
import type { ReactNode } from 'react';
import { nationalPhone, shortDate } from '../format.ts';
import { ageText, SEX_WORD, usePatientText } from '../text.ts';
import { MergeDropped } from './merge-dropped.tsx';
import {
  FIELD_WORD,
  type MergeField,
  type MergePreview,
  type MergeSide,
  mergeHint,
  mergeValue,
} from './merge-text.ts';

type Card = MergePreview['keep'];

function Section({
  title,
  text,
  aside,
  children,
}: {
  title: string;
  text?: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardBody>
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-start gap-3">
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <h2 className="m-0 text-heading-sm leading-heading font-semibold">{title}</h2>
              {text !== undefined && (
                <p className="m-0 text-data leading-body text-text-muted">{text}</p>
              )}
            </div>
            {aside}
          </div>
          {children}
        </div>
      </CardBody>
    </Card>
  );
}

function Side({ card, kept }: { card: Card; kept: boolean }) {
  const text = usePatientText();
  const reads = text('mergeOpenings', { count: card.readCount });
  const date = shortDate(card.createdAt);
  return (
    <div
      className={cn(
        'flex min-w-0 flex-col gap-2 rounded-card border p-3',
        kept ? 'border-brand-primary bg-selection-subtle' : 'border-border-default',
      )}
    >
      <div>
        <Badge tone={kept ? 'success' : 'neutral'} icon={kept ? 'check' : 'archive'}>
          {text(kept ? 'mergeKeeps' : 'mergeBecomes')}
        </Badge>
      </div>
      <RecordHeader
        compact
        aria-label={text(kept ? 'mergeKeptFile' : 'mergeMergedFile')}
        title={card.displayName}
        idLabel={text('fileLabel')}
        idValue={String(card.fileNumber)}
        badges={[
          { label: text(SEX_WORD[card.sex]) },
          card.birthDateEstimated
            ? { label: ageText(text, card.birthDate, true) }
            : { label: ageText(text, card.birthDate, false), icon: 'calendar' as const },
        ]}
        meta={
          card.branchName === null
            ? text('mergeCardMetaNoBranch', { date, reads })
            : text('mergeCardMeta', { date, branch: card.branchName, reads })
        }
      />
    </div>
  );
}

export function MergeCompare({
  preview,
  choices,
  onChoice,
  onKeep,
}: {
  preview: MergePreview;
  choices: Partial<Record<MergeField, MergeSide>>;
  onChoice: (field: MergeField, side: MergeSide) => void;
  /** Keep this chart instead (its id): the preview is asked again. */
  onKeep: (id: string) => void;
}) {
  const text = usePatientText();
  const { keep, other } = preview;
  const [older, newer] = keep.createdAt <= other.createdAt ? [keep, other] : [other, keep];
  const none = text('mergeNothing');
  const filled = preview.fieldsFilled.map((f) => f.label).join('، ');
  const doctors = preview.doctorsJoined.map((d) => d.name).join('، ');

  return (
    <>
      <Section title={text('mergeKeepTitle')} text={text('mergeKeepText')}>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <Side card={keep} kept />
          <Side card={other} kept={false} />
        </div>
        <RadioGroup
          label={text('mergeKeptFile')}
          orientation="horizontal"
          hint={text('mergeKeepHint')}
          value={keep.id}
          onValueChange={(next) => {
            if (next !== keep.id) onKeep(next);
          }}
        >
          {[older, newer].map((c) => (
            <Radio
              key={c.id}
              value={c.id}
              description={
                c === older
                  ? text('mergeOlder', { date: shortDate(c.createdAt) })
                  : shortDate(c.createdAt)
              }
            >
              {text('mergeFileN', { number: c.fileNumber })}
            </Radio>
          ))}
        </RadioGroup>
      </Section>

      <Section
        title={text('mergeFieldsTitle')}
        text={text('mergeFieldsText')}
        aside={
          <Badge tone="neutral" icon="check">
            {text('mergeSame', { count: preview.sameCount })}
          </Badge>
        }
      >
        {preview.differences.length === 0 ? (
          <p className="m-0 text-data leading-body text-text-muted">{text('mergeNoDiff')}</p>
        ) : (
          <div className="flex flex-col gap-4">
            {preview.differences.map((d) => {
              const hint = mergeHint(text, d);
              return (
                <RadioGroup
                  key={d.field}
                  label={text(FIELD_WORD[d.field])}
                  orientation="horizontal"
                  {...(hint === undefined ? {} : { hint })}
                  value={choices[d.field] ?? 'keep'}
                  onValueChange={(next) => {
                    onChoice(d.field, next === 'other' ? 'other' : 'keep');
                  }}
                >
                  <Radio value="keep" description={text('mergeFrom', { number: keep.fileNumber })}>
                    {mergeValue(text, d.field, d.keepValue, d.keepEstimated)}
                  </Radio>
                  <Radio
                    value="other"
                    description={text('mergeFrom', { number: other.fileNumber })}
                  >
                    {mergeValue(text, d.field, d.otherValue, d.otherEstimated)}
                  </Radio>
                </RadioGroup>
              );
            })}
          </div>
        )}
        <MergeDropped preview={preview} />
      </Section>

      <Section title={text('mergeJoinedTitle')}>
        <DescriptionList
          aria-label={text('mergeJoined')}
          sections={[
            {
              id: 'joined',
              rows: [
                {
                  id: 'filled',
                  label: text('mergeFilled'),
                  value:
                    filled === ''
                      ? none
                      : text('mergeFilledValue', { number: other.fileNumber, labels: filled }),
                },
                {
                  id: 'doctors',
                  label: text('mergeDoctors'),
                  value: doctors === '' ? none : text('mergeDoctorsValue', { names: doctors }),
                },
                {
                  id: 'later',
                  label: text('mergeLaterLabel'),
                  value: text('mergeLaterValue', {
                    other: other.fileNumber,
                    keep: keep.fileNumber,
                  }),
                },
              ],
            },
          ]}
        />
        <Callout tone="info" icon="users">
          {text('mergeFamilyNote', {
            phone: `⁦${nationalPhone(preview.familyPhone)}⁩`,
          })}
        </Callout>
      </Section>
    </>
  );
}
