// «المفضلة» of «قوالبي وباقاتي» (slice A-08-07; `A08Templates`; spec A-08 criterion 45): the drugs one
// starred in a prescription, each with one's usual dose, which is changed here and offered there.
import { instructionOf } from '@shifa/clinical-templates/instruction';
import { Button, useToast } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useShell } from '../../providers.tsx';
import { clinicalResult } from '../data.ts';
import { type DrugStart, rxKey, sameDrug, useUsualDose } from '../prescription/data.ts';
import { LineEditor } from '../prescription/line-editor.tsx';
import { type DraftLine, drugLine, drugWords } from '../prescription/model.ts';
import { Row, Rows } from './rows.tsx';
import { useTemplateText } from './text.ts';

type Favourite = DrugStart['favourites'][number];

export function Favourites({
  tenantId,
  items,
  online,
}: {
  tenantId: string;
  items: readonly Favourite[];
  online: boolean;
}) {
  const text = useTemplateText();
  const toast = useToast();
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const usual = useUsualDose(tenantId);
  const [writing, setWriting] = useState<DraftLine | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const failed = (limit: boolean) => {
    toast.show({ type: 'error', title: text(limit ? 'favouriteLimit' : 'changeFailed') });
  };
  const save = async () => {
    if (writing === null) return;
    const { id, drug, dose } = writing;
    if (drug === null || dose === null) return;
    setBusy(id);
    const end = await usual(drug, dose);
    setBusy(null);
    if (end !== 'done') {
      failed(end === 'limit');
      return;
    }
    setWriting(null);
    toast.show({ type: 'success', title: text('doseSaved', { name: drugWords(drug) }) });
  };
  const take = async ({ drug }: Favourite) => {
    setBusy(drug.id);
    const result = await clinicalResult(() =>
      shell.api.DELETE('/me/favourite-drugs/{source}/{drugId}', {
        params: { path: { source: drug.source, drugId: drug.id } },
      }),
    );
    setBusy(null);
    if (result.kind !== 'ok') {
      failed(false);
      return;
    }
    queryClient.setQueryData<DrugStart>(rxKey(tenantId, 'drugs'), (old) =>
      old === undefined
        ? old
        : { ...old, favourites: old.favourites.filter((f) => !sameDrug(f.drug, drug)) },
    );
    toast.show({ type: 'success', title: text('unfavourited', { name: drugWords(drug) }) });
  };
  return (
    <Rows label={text('sectionFavourites')}>
      {items.map((favourite) => {
        const { drug, dose } = favourite;
        const name = drugWords(drug);
        const written = writing?.drug ?? null;
        const open = writing !== null && written !== null && sameDrug(written, drug);
        return (
          <Row
            key={`${drug.source}:${drug.id}`}
            name={name}
            what={
              dose === null
                ? text('usualDoseNone')
                : text('usualDose', { dose: instructionOf(dose, drug.form) })
            }
            {...(drug.state === 'active'
              ? {}
              : { badges: [{ label: text('badgeWithdrawnDrug'), tone: 'warning' as const }] })}
            tools={
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  startIcon="pencil"
                  aria-expanded={open}
                  aria-label={text('doseEditOf', { name })}
                  disabled={!online}
                  onClick={() => {
                    setWriting(open ? null : drugLine(drug, dose));
                  }}
                >
                  {text(open ? 'back' : 'doseEdit')}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={text('unfavouriteOf', { name })}
                  loading={busy === drug.id}
                  disabled={!online}
                  onClick={() => take(favourite)}
                >
                  {text('unfavourite')}
                </Button>
              </>
            }
          >
            {open && (
              <LineEditor
                line={writing}
                onChange={setWriting}
                onDone={() => void save()}
                doseOnly={{ label: text('doseSave'), busy: busy === writing.id }}
              />
            )}
          </Row>
        );
      })}
    </Rows>
  );
}
