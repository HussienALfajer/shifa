// One drug of «أدوية العيادة» (slice A-08-07; `A08ClinicDrugs`), with what the server allows on it.
import { DRUG_GROUPS_2026_1 } from '@shifa/clinical-templates/drug-groups';
import { Button } from '@shifa/ui';
import { drugWords } from '../prescription/model.ts';
import { FORM_WORD, useRxText } from '../prescription/text.ts';
import { Row } from '../templates/rows.tsx';
import { usedWords, useTemplateText } from '../templates/text.ts';
import type { ClinicDrug } from './data.ts';

const groupName = (key: string | null) =>
  DRUG_GROUPS_2026_1.find((g) => g.key === key)?.nameAr ?? null;

export function DrugRow({
  item,
  writes,
  busy,
  onEdit,
  onArchive,
  onRestore,
}: {
  item: ClinicDrug;
  writes: boolean;
  busy: boolean;
  onEdit: () => void;
  onArchive: () => void;
  onRestore: () => unknown;
}) {
  const text = useTemplateText();
  const rx = useRxText();
  const { drug, addedByName, useCount, allowed } = item;
  const name = drugWords(drug);
  const group = groupName(drug.group);
  const used = usedWords(text, 'template', { useCount, lastUsedAt: null });
  const archived = drug.state === 'archived';
  return (
    <Row
      name={name}
      what={[rx(FORM_WORD[drug.form]), ...drug.tradeNames].join(' · ')}
      badges={[
        group === null
          ? { label: text('noGroup'), tone: 'warning' }
          : { label: group, tone: 'neutral' },
      ]}
      meta={addedByName === null ? used : text('drugMeta', { name: addedByName, used })}
      tools={
        <>
          {!archived && allowed.includes('edit_drug') && (
            <Button
              variant="ghost"
              size="sm"
              startIcon="pencil"
              aria-label={text('editOf', { name })}
              disabled={!writes}
              onClick={onEdit}
            >
              {text('edit')}
            </Button>
          )}
          {allowed.includes('archive_drug') &&
            (archived ? (
              <Button
                variant="secondary"
                size="sm"
                aria-label={text('restoreOf', { name })}
                loading={busy}
                disabled={!writes}
                onClick={onRestore}
              >
                {text('restore')}
              </Button>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                startIcon="archive"
                aria-label={text('archiveOf', { name })}
                disabled={!writes}
                onClick={onArchive}
              >
                {text('archive')}
              </Button>
            ))}
        </>
      }
    />
  );
}
