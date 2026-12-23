// «التشخيص» of the visit (slice A-07-12; `A07Visit`, `A07DiagnosisPicker`): what was added, and
// for the visit's doctor while it is a draft «أضف تشخيصًا» and each row's menu: how sure, the side
// of what has one, whether it ended, one's favourites, and taking it out.
import {
  Badge,
  Button,
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  Submenu,
  useToast,
} from '@shifa/ui';
import { useState } from 'react';
import { useShell } from '../../providers.tsx';
import { type ClinicalResult, clinicalResult, type Visit } from '../data.ts';
import { KeptRow } from '../device/kept-row.tsx';
import { useKeptRemoval } from '../device/removal.tsx';
import { useKeptWrites } from '../device/use-kept-writes.ts';
import { Nothing, Panel } from '../panel.tsx';
import { SIDE_WORD, useClinicalText } from '../text.ts';
import { CERTAINTY_WORD } from './chosen.tsx';
import { type StartRead, useFavourite } from './data.ts';
import { type Diagnosis, isSame, nameOf } from './model.ts';
import { DiagnosisPicker, listLine } from './picker.tsx';

const SIDES = ['right', 'left', 'both'] as const;
type Change = Partial<Pick<Diagnosis, 'certainty' | 'laterality' | 'status'>>;

function RowMenu({
  diagnosis: d,
  favourite,
  onChange,
  onFavourite,
  onRemove,
}: {
  diagnosis: Diagnosis;
  /** Null while one's favourites are not known. */
  favourite: boolean | null;
  onChange: (change: Change) => void;
  onFavourite: () => void;
  onRemove: () => void;
}) {
  const text = useClinicalText();
  const name = nameOf(d);
  const onAction = (value: string) => {
    if (value === 'certainty')
      onChange({ certainty: d.certainty === 'confirmed' ? 'provisional' : 'confirmed' });
    else if (value === 'status')
      onChange({ status: d.status === 'active' ? 'resolved' : 'active' });
    else if (value === 'favourite') onFavourite();
    else if (value === 'remove') onRemove();
    else onChange({ laterality: SIDES.find((s) => s === value) ?? null });
  };
  return (
    <Menu onAction={onAction}>
      <MenuTrigger
        icon="dots"
        variant="ghost"
        size="sm"
        aria-label={text('diagnosisMenu', { name })}
      />
      <MenuContent title={name}>
        <MenuItem value="certainty">
          {text(
            d.certainty === 'confirmed' ? 'diagnosisMakeProvisional' : 'diagnosisMakeConfirmed',
          )}
        </MenuItem>
        {d.list?.lateral === true && (
          <Submenu label={text('side')}>
            {[...SIDES, null].map((side) => (
              <MenuItem
                key={side ?? 'none'}
                value={side ?? 'none'}
                icon={d.laterality === side ? 'check' : undefined}
              >
                {text(side === null ? 'sideNone' : SIDE_WORD[side])}
              </MenuItem>
            ))}
          </Submenu>
        )}
        <MenuItem value="status">
          {text(d.status === 'active' ? 'diagnosisMakeResolved' : 'diagnosisMakeActive')}
        </MenuItem>
        {favourite !== null && (
          <MenuItem value="favourite">
            {text(favourite ? 'diagnosisUnfavourite' : 'diagnosisFavourite')}
          </MenuItem>
        )}
        <MenuSeparator />
        <MenuItem value="remove" icon="trash" danger>
          {text('diagnosisRemove')}
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}

function Row({ diagnosis: d, menu }: { diagnosis: Diagnosis; menu: React.ReactNode }) {
  const text = useClinicalText();
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border-default py-2 first:border-t-0">
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <strong className="text-data leading-body">{nameOf(d)}</strong>
        <span className="flex flex-wrap items-center gap-2 text-caption leading-body text-text-muted">
          {d.list === null ? (
            <Badge tone="outline">{text('diagnosisFreeText')}</Badge>
          ) : (
            <bdi dir="ltr">
              {d.list.code} · {d.list.nameEn}
            </bdi>
          )}
          {d.laterality !== null && <span>{text(SIDE_WORD[d.laterality])}</span>}
        </span>
      </span>
      {d.status === 'resolved' && <Badge tone="neutral">{text('diagnosisResolved')}</Badge>}
      <Badge tone={d.certainty === 'confirmed' ? 'success' : 'neutral'}>
        {text(CERTAINTY_WORD[d.certainty])}
      </Badge>
      {menu}
    </li>
  );
}

export function DiagnosesCard({
  tenantId,
  visit,
  start,
  online,
  around,
}: {
  tenantId: string;
  visit: Visit;
  start: StartRead;
  online: boolean;
  /** Runs a write; when it answers true the visit is read again. */
  around: (write: () => Promise<boolean>) => Promise<boolean>;
}) {
  const text = useClinicalText();
  const toast = useToast();
  const { shell } = useShell();
  const kept = useKeptWrites(visit.id);
  const removal = useKeptRemoval();
  const favour = useFavourite(tenantId, visit.patient.id);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const mayAdd = visit.allowed.includes('add_diagnosis');
  const mayEdit = visit.allowed.includes('edit_diagnosis') && online && !busy;
  const known = start.data;
  const caption = mayAdd ? listLine(text, known) : null;

  /** A row's write: the visit is read after it, and after a refusal that says it changed. */
  const write = async (send: () => Promise<ClinicalResult<unknown>>, done?: string) => {
    setBusy(true);
    await around(async () => {
      const result = await send();
      if (result.kind === 'ok') {
        if (done !== undefined) toast.show({ type: 'success', title: done });
        return true;
      }
      // Changed, signed or removed from another device.
      const moved = result.kind === 'refused' && (result.status === 409 || result.status === 404);
      toast.show({
        type: 'error',
        title: text(moved ? 'diagnosisChangeStale' : 'diagnosisChangeFailed'),
      });
      return moved;
    });
    setBusy(false);
  };
  const path = (d: Diagnosis) => ({ id: visit.id, diagnosisId: d.id });
  const change = (d: Diagnosis, to: Change) =>
    write(() =>
      clinicalResult(() =>
        shell.api.PATCH('/clinical/visits/{id}/diagnoses/{diagnosisId}', {
          params: { path: path(d) },
          body: { expectVersion: d.version, ...to },
        }),
      ),
    );
  const remove = (d: Diagnosis) =>
    write(
      () =>
        clinicalResult(() =>
          shell.api.DELETE('/clinical/visits/{id}/diagnoses/{diagnosisId}', {
            params: { path: path(d), query: { expectVersion: d.version } },
          }),
        ),
      text('diagnosisRemoved', { name: nameOf(d) }),
    );
  const favourite = async (d: Diagnosis) => {
    if (!known) return;
    const outcome = await favour(d, known);
    const name = nameOf(d);
    if (outcome === 'on')
      toast.show({ type: 'success', title: text('diagnosisFavourited', { name }) });
    else if (outcome === 'off')
      toast.show({ type: 'success', title: text('diagnosisUnfavourited', { name }) });
    else
      toast.show({
        type: 'error',
        title: text(outcome === 'limit' ? 'diagnosisFavouriteLimit' : 'diagnosisChangeFailed'),
      });
  };

  return (
    <Panel
      data-testid="visit-diagnoses"
      title={text('diagnosis')}
      {...(caption === null ? {} : { caption })}
      action={
        mayAdd && (
          <Button
            variant="secondary"
            startIcon="plus"
            disabled={!online && kept.device === null}
            onClick={() => {
              setPicking(true);
            }}
          >
            {text('diagnosisAdd')}
          </Button>
        )
      }
    >
      {visit.diagnoses.length === 0 && kept.diagnoses.length === 0 && (
        <Nothing>
          {/* What signing needs is said to who can sign. */}
          {text(visit.allowed.includes('sign') ? 'diagnosisNone' : 'diagnosisNoneSigned')}
        </Nothing>
      )}
      {visit.diagnoses.length > 0 && (
        <ul className="m-0 flex list-none flex-col p-0">
          {visit.diagnoses.map((d) => (
            <Row
              key={d.id}
              diagnosis={d}
              menu={
                mayEdit && (
                  <RowMenu
                    diagnosis={d}
                    favourite={known ? known.favourites.some((f) => isSame(f, d)) : null}
                    onChange={(to) => void change(d, to)}
                    onFavourite={() => void favourite(d)}
                    onRemove={() => void remove(d)}
                  />
                )
              }
            />
          ))}
        </ul>
      )}
      {kept.diagnoses.length > 0 && (
        <ul aria-label={text('keptTray')} className="m-0 flex list-none flex-col p-0">
          {kept.diagnoses.map(({ id, named, body, problem }) => (
            <KeptRow
              key={id}
              name={nameOf(named)}
              problem={problem}
              onRetry={() => void kept.device?.retry(id)}
              onRemove={() => {
                removal.ask(nameOf(named), () => kept.device?.remove('write', id));
              }}
            >
              <strong className="text-data leading-body">{nameOf(named)}</strong>
              <span className="flex flex-wrap items-center gap-2 text-caption leading-body text-text-muted">
                {named.list === null && <Badge tone="outline">{text('diagnosisFreeText')}</Badge>}
                {[
                  text(CERTAINTY_WORD[body.certainty]),
                  ...(body.laterality === null ? [] : [text(SIDE_WORD[body.laterality])]),
                ].join(' · ')}
              </span>
            </KeptRow>
          ))}
        </ul>
      )}
      {removal.question}
      {picking && (
        <DiagnosisPicker
          tenantId={tenantId}
          visit={visit}
          start={start}
          kept={kept}
          around={around}
          onClose={() => {
            setPicking(false);
          }}
        />
      )}
    </Panel>
  );
}
