// «أضف دواء» (slice A-08-06; `A08Prescription` states `search`, `searchWarn`, `noHit`, `full`,
// `offline`; spec A-08 criteria 3, 4, 15, 54): one field over one's favourites, the drugs used
// lately, the clinic's and the platform's; the allergy is said before the drug is picked. What is
// not in a list goes as free text, or into the clinic's drugs. The words searched travel in a body.

import type { Schemas } from '@shifa/api-client-ts';
import { instructionOf } from '@shifa/clinical-templates/instruction';
import { DRUG_RULES, PRESCRIPTION_RULES } from '@shifa/contracts';
import type { PrescriptionsKey } from '@shifa/i18n';
import {
  Button,
  Callout,
  foldArabic,
  GroupedPicker,
  type GroupedPickerGroup,
  type GroupedPickerOption,
  Input,
  ToggleChip,
} from '@shifa/ui';
import { useEffect, useRef, useState } from 'react';
import { useShell } from '../../providers.tsx';
import { clinicalResult } from '../data.ts';
import { Nothing } from '../panel.tsx';
import { type DrugStart, sameDrug } from './data.ts';
import type { DeviceCheck } from './device-check.ts';
import { type Dose, type Drug, drugWords } from './model.ts';
import { FORM_WORD, type RxText, useRxText } from './text.ts';

type Found = Schemas['DrugFound'];

const WAIT_MS = 250;

interface Search {
  query: string;
  /** The answer to `query`; null while none is asked or it failed. */
  found: Found[] | null;
  searching: boolean;
  failed: boolean;
}
const NOTHING: Search = { query: '', found: null, searching: false, failed: false };

const asked = (query: string) => {
  const words = query.trim();
  return words.length >= DRUG_RULES.queryMin && words.length <= DRUG_RULES.queryMax ? words : null;
};

/** The search as one types: only the last text typed is answered. */
function useDrugSearch(prescriptionId: string | null, online: boolean) {
  const { shell } = useShell();
  const [state, setState] = useState(NOTHING);
  const turn = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stop = () => {
    turn.current += 1;
    if (timer.current !== null) clearTimeout(timer.current);
  };
  useEffect(() => stop, []);
  const type = (query: string) => {
    stop();
    const mine = turn.current;
    const words = asked(query);
    const asks = online && words !== null;
    // In the same update as the text: nothing of an earlier search can be picked meanwhile.
    setState({ query, found: null, searching: asks, failed: false });
    if (!asks) return;
    timer.current = setTimeout(() => {
      void clinicalResult(() =>
        shell.api.POST('/clinical/drugs/search', {
          body: { query: words, ...(prescriptionId === null ? {} : { prescriptionId }) },
        }),
      ).then((result) => {
        if (turn.current !== mine) return;
        const ok = result.kind === 'ok';
        setState({
          query,
          found: ok ? result.value.items : null,
          searching: false,
          failed: !ok,
        });
      });
    }, WAIT_MS);
  };
  return { ...state, type };
}

const has = (drugs: readonly Drug[], drug: Drug) => drugs.some((d) => sameDrug(d, drug));

/** Without a connection: what was read when the page opened, with the device's own check. */
function kept(start: DrugStart, query: string, check: DeviceCheck | null): Found[] {
  const words = foldArabic(query).toLowerCase();
  const says = (drug: Drug) =>
    [drug.nameLatin, drug.nameAr, ...drug.tradeNames].some(
      (n) => n !== null && foldArabic(n).toLowerCase().includes(words),
    );
  const mine = start.favourites.map((f) => f.drug);
  return [...mine, ...start.recent.filter((d) => !has(mine, d))].filter(says).map((drug) => ({
    drug,
    favourite: has(mine, drug),
    safety: check?.({ drug, free: null }) ?? null,
  }));
}

function optionOf(text: RxText, { drug, safety }: Found, usual: Dose | null): GroupedPickerOption {
  const note = [
    drug.nameLatin === null ? null : drug.nameAr,
    text(FORM_WORD[drug.form]),
    usual === null ? null : instructionOf(usual, drug.form),
  ];
  return {
    value: `${drug.source}:${drug.id}`,
    label: drugWords(drug),
    note: note.filter((n) => n !== null && n !== '').join(' · '),
    badges: [
      ...(safety?.state === 'match'
        ? [{ label: text('foundMatch'), tone: 'danger' as const }]
        : safety?.state === 'related'
          ? [{ label: text('foundRelated'), tone: 'warning' as const }]
          : []),
      ...(drug.special ? [{ label: text('badgeSpecial'), tone: 'outline' as const }] : []),
    ],
  };
}

function groupsOf(
  text: RxText,
  found: readonly Found[],
  start: DrugStart | undefined,
): GroupedPickerGroup[] {
  const recent = start?.recent ?? [];
  const usual = (drug: Drug) => start?.favourites.find((f) => sameDrug(f.drug, drug))?.dose ?? null;
  const groupOf = ({ drug, favourite }: Found) =>
    favourite ? 'mine' : has(recent, drug) ? 'recent' : drug.source;
  const titles = [
    ['mine', 'groupMine'],
    ['recent', 'groupRecent'],
    ['clinic', 'groupClinic'],
    ['platform', 'groupPlatform'],
  ] as const satisfies [string, PrescriptionsKey][];
  return titles.map(([id, title]) => ({
    id,
    title: text(title),
    options: found.filter((f) => groupOf(f) === id).map((f) => optionOf(text, f, usual(f.drug))),
  }));
}

export interface DrugFieldProps {
  /** Null in a template or a bundle: there is no patient, so no allergy to compare with. */
  prescriptionId: string | null;
  start: DrugStart | undefined;
  /** 15 lines: nothing more is added. */
  full: boolean;
  online: boolean;
  /** Without a connection: the device's own word about a drug. */
  check: DeviceCheck | null;
  /** `edit`: the line's editor opens. */
  onAdd: (drug: Drug, dose: Dose | null, edit: boolean) => void;
  onFree: (name: string) => void;
  /** «أضفه إلى أدوية العيادة»: asks for its strength and form. */
  onNew: (name: string) => void;
}

export function DrugField(props: DrugFieldProps) {
  const { prescriptionId, start, full, online, onAdd, onFree, onNew } = props;
  const text = useRxText();
  const search = useDrugSearch(prescriptionId, online);
  if (full)
    return (
      <Input
        label={text('find')}
        placeholder={text('findPlaceholder')}
        startIcon="magnifying-glass"
        disabled
        value=""
        hint={text('findFull', { max: PRESCRIPTION_RULES.linesMax })}
      />
    );
  const words = asked(search.query);
  const found =
    words === null
      ? []
      : online || start === undefined
        ? (search.found ?? [])
        : kept(start, words, props.check);
  const name = words?.slice(0, PRESCRIPTION_RULES.freeNameMax) ?? null;
  const favourites = start?.favourites ?? [];
  const usual = (drug: Drug) => favourites.find((f) => sameDrug(f.drug, drug))?.dose ?? null;
  const clear = () => {
    search.type('');
  };
  return (
    <div className="flex flex-col gap-4">
      <div data-testid="drug-search" className="flex flex-col gap-2">
        <GroupedPicker
          label={text('find')}
          placeholder={text('findPlaceholder')}
          {...(online ? {} : { hint: text('findOffline') })}
          query={search.query}
          onQueryChange={search.type}
          loading={search.searching}
          loadingLabel={text('findSearching')}
          groups={groupsOf(text, found, start)}
          onSelect={(value) => {
            const hit = found.find((f) => `${f.drug.source}:${f.drug.id}` === value);
            if (!hit) return;
            clear();
            onAdd(hit.drug, usual(hit.drug), true);
          }}
          {...(name === null
            ? {}
            : {
                freeText: {
                  label: text('addFree', { name }),
                  description: text('addFreeText'),
                  onSelect: () => {
                    clear();
                    onFree(name);
                  },
                },
              })}
          emptyState={
            words !== null && online && !search.failed ? (
              <Nothing>{text('findNone')}</Nothing>
            ) : null
          }
          notice={
            search.failed ? (
              <Callout tone="warning" title={text('findFailedTitle')}>
                {text('findFailedText')}
              </Callout>
            ) : undefined
          }
        />
        {name !== null && online && !search.searching && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Button
              variant="ghost"
              size="sm"
              startIcon="plus"
              onClick={() => {
                clear();
                onNew(name);
              }}
            >
              {text('addClinic', { name })}
            </Button>
            <span className="text-caption leading-body text-text-muted">
              {text('addClinicText')}
            </span>
          </div>
        )}
      </div>
      {favourites.length > 0 && (
        <div
          role="group"
          aria-label={text('groupMine')}
          className="flex flex-wrap items-center gap-2"
        >
          <span aria-hidden="true" className="text-caption text-text-muted">
            {text('mine')}
          </span>
          {favourites.slice(0, FAVOURITES_SHOWN).map(({ drug, dose }) => (
            <ToggleChip
              key={`${drug.source}:${drug.id}`}
              tone="mine"
              icon="plus"
              aria-label={text('mineAdd', { name: drugWords(drug) })}
              onClick={() => {
                // Without a usual dose there is something to fill at once.
                onAdd(drug, dose, dose === null);
              }}
            >
              {drugWords(drug)}
            </ToggleChip>
          ))}
        </div>
      )}
    </div>
  );
}

/** One press each; the others are found by typing. */
const FAVOURITES_SHOWN = 8;
