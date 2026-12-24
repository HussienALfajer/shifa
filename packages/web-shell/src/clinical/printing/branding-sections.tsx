// The sections of «هوية العيادة والطباعة» (slice A-08-08; `A08Branding`; spec A-08 criteria 28, 29, 32, 51,
// 52): the logo and the words, each kind's paper, what the money papers take, and a branch's own words.
import { PRINT_RULES } from '@shifa/contracts';
import {
  Button,
  Checkbox,
  ImageUploadField,
  Input,
  NumberInput,
  SegmentedControl,
  type SegmentedControlItem,
  ToggleChip,
} from '@shifa/ui';
import { type ReactNode, useId } from 'react';
import type { Draft, LayoutKind, Problem } from './branding-draft.ts';
import type { PrintSettings } from './data.ts';
import { usePrintingText } from './text.ts';
import { type ImageUpload, MAX_MB } from './use-print-image.ts';

export interface SectionProps {
  /** With what was typed. */
  page: PrintSettings;
  problems: Readonly<Record<string, Problem>>;
  locked: boolean;
  onField: (path: string, value: Draft[string]) => void;
}

/** A choice with its name before it, on one line where there is room. */
export function Choice({
  label,
  value,
  items,
  disabled,
  onChange,
}: {
  label: string;
  value: string;
  items: readonly SegmentedControlItem[];
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <span aria-hidden="true" className="basis-(--shifa-width-24) text-data leading-body">
        {label}
      </span>
      <SegmentedControl
        aria-label={label}
        value={value}
        items={items}
        disabled={disabled}
        onValueChange={onChange}
      />
    </div>
  );
}

export function IdentitySection({
  page: { branding },
  problems,
  locked,
  onField,
  logo,
  upload,
  onPick,
  onRemove,
  missing,
}: SectionProps & {
  /** Asked for, and the branch on the sample has none saved. */
  missing: readonly ('showAddress' | 'showPhones')[];
  /** The picture as the papers take it. */
  logo: string | undefined;
  upload: ImageUpload;
  onPick: (file: File) => void;
  onRemove: () => void;
}) {
  const text = usePrintingText();
  const branchId = useId();
  const words = (path: string) => (value: string) => {
    onField(path, value);
  };
  return (
    <>
      <ImageUploadField
        label={text('logo')}
        hint={text('imageHint', { max: MAX_MB })}
        value={logo}
        state={
          locked
            ? 'disabled'
            : upload.kind === 'sending'
              ? 'uploading'
              : upload.kind === 'refused'
                ? 'refused'
                : branding.logo === null
                  ? 'empty'
                  : 'set'
        }
        progress={upload.kind === 'sending' ? upload.percent : undefined}
        error={upload.kind === 'refused' ? text(upload.why.key, upload.why.values) : undefined}
        words={{ replace: text('logoReplace'), remove: text('logoRemove') }}
        onPick={onPick}
        onRemove={onRemove}
      />
      <Input
        label={text('printedName')}
        required
        maxLength={PRINT_RULES.nameMax}
        disabled={locked}
        value={branding.printedName}
        error={problems['branding.printedName'] && text('printedNameMissing')}
        onValueChange={words('branding.printedName')}
      />
      <Input
        label={text('secondLine')}
        maxLength={PRINT_RULES.secondLineMax}
        disabled={locked}
        value={branding.secondLine ?? ''}
        onValueChange={words('branding.secondLine')}
      />
      <Input
        label={text('footerOptional')}
        maxLength={PRINT_RULES.footerMax}
        disabled={locked}
        value={branding.footer ?? ''}
        onValueChange={words('branding.footer')}
      />
      <div
        role="group"
        aria-labelledby={branchId}
        className="flex flex-col gap-2 border-t border-border-default pt-4"
      >
        <span id={branchId} className="text-body leading-heading font-semibold">
          {text('fromBranch')}
        </span>
        {(['showAddress', 'showPhones'] as const).map((key) => (
          <Checkbox
            key={key}
            checked={branding[key]}
            disabled={locked}
            onCheckedChange={(on) => {
              onField(`branding.${key}`, on);
            }}
          >
            {text(key)}
          </Checkbox>
        ))}
        {missing.map((key) => (
          <span
            key={key}
            role="status"
            className="text-caption leading-body text-status-warning-fg"
          >
            {text(key === 'showAddress' ? 'noAddress' : 'noPhone')}
          </span>
        ))}
        <span className="text-caption leading-body text-text-muted">{text('fromBranchText')}</span>
      </div>
    </>
  );
}

export function LayoutSection({
  kind,
  page,
  problems,
  locked,
  onField,
  measuring,
  onMeasure,
}: SectionProps & { kind: LayoutKind; measuring: boolean; onMeasure: () => void }) {
  const text = usePrintingText();
  const layout = page.layouts[kind];
  const at = (field: string) => `layouts.${kind}.${field}`;
  const choose = (field: string) => (value: string) => {
    onField(at(field), value);
  };
  const mm = (field: 'topMm' | 'bottomMm', min: number, max: number) => (
    <NumberInput
      label={text(field)}
      unit={text('mm')}
      min={min}
      max={max}
      disabled={locked}
      value={layout[field]}
      error={problems[at(field)] && text('mmRange', { min: String(min), max: String(max) })}
      onValueChange={(value) => {
        onField(at(field), value);
      }}
    />
  );
  return (
    <>
      <Choice
        label={text('paper')}
        value={layout.paper}
        disabled={locked}
        // A report is always A4.
        items={[
          { value: 'a5', label: 'A5', disabled: kind === 'report' },
          { value: 'a4', label: 'A4' },
        ]}
        onChange={choose('paper')}
      />
      <Choice
        label={text('header')}
        value={layout.header}
        disabled={locked}
        items={[
          { value: 'system', label: text('headerSystem') },
          { value: 'preprinted', label: text('headerPreprinted') },
        ]}
        onChange={choose('header')}
      />
      {layout.header === 'preprinted' ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {mm('topMm', PRINT_RULES.topMin, PRINT_RULES.topMax)}
            {mm('bottomMm', PRINT_RULES.bottomMin, PRINT_RULES.bottomMax)}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="secondary" startIcon="printer" onClick={onMeasure}>
              {text(measuring ? 'measureBack' : 'measure')}
            </Button>
            <span className="min-w-0 flex-1 basis-(--shifa-width-60) text-caption leading-body text-text-muted">
              {text('measureText')}
            </span>
          </div>
        </>
      ) : (
        <Choice
          label={text('logoPlace')}
          value={layout.logo}
          disabled={locked}
          items={[
            { value: 'right', label: text('logoRight') },
            { value: 'centre', label: text('logoCentre') },
            { value: 'none', label: text('logoNone') },
          ]}
          onChange={choose('logo')}
        />
      )}
      <Choice
        label={text('textSize')}
        value={layout.text}
        disabled={locked}
        items={[
          { value: 'normal', label: text('textNormal') },
          { value: 'large', label: text('textLarge') },
        ]}
        onChange={choose('text')}
      />
      <Checkbox
        checked={layout.fileNumber}
        disabled={locked}
        onCheckedChange={(on) => {
          onField(at('fileNumber'), on);
        }}
      >
        {text('fileNumber')}
      </Checkbox>
    </>
  );
}

export function ReceiptSection() {
  const text = usePrintingText();
  return (
    <>
      <p className="m-0 text-data leading-body">{text('receiptText', { paper: 'A5' })}</p>
      <p className="m-0 text-caption leading-body text-text-muted">{text('receiptNote')}</p>
    </>
  );
}

export interface Pick {
  value: string;
  label: ReactNode;
}

/** One of a few, as chips. */
export function Chips({
  label,
  value,
  items,
  onPick,
}: {
  label: string;
  value: string;
  items: readonly Pick[];
  onPick: (value: string) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {items.map((item) => (
        <ToggleChip
          key={item.value}
          pressed={item.value === value}
          onClick={() => {
            onPick(item.value);
          }}
        >
          {item.label}
        </ToggleChip>
      ))}
    </div>
  );
}

export function BranchesSection({
  page,
  locked,
  onField,
  branchId,
  onBranch,
}: SectionProps & { branchId: string; onBranch: (id: string) => void }) {
  const text = usePrintingText();
  const { branding, branches } = page;
  const branch = branches.find((b) => b.id === branchId);
  return (
    <>
      <Chips
        label={text('branchPick')}
        value={branchId}
        items={branches.map((b) => ({ value: b.id, label: <bdi>{b.name}</bdi> }))}
        onPick={onBranch}
      />
      {branch !== undefined &&
        (['secondLine', 'footer'] as const).map((key) => (
          <Input
            key={`${branchId}:${key}`}
            label={text(key)}
            maxLength={key === 'footer' ? PRINT_RULES.footerMax : PRINT_RULES.secondLineMax}
            disabled={locked}
            // What the branch prints while its own is empty.
            placeholder={branding[key] ?? text('footerNone')}
            value={branch[key] ?? ''}
            onValueChange={(value) => {
              onField(`branches.${branchId}.${key}`, value);
            }}
          />
        ))}
      <span className="text-caption leading-body text-text-muted">{text('branchEmpty')}</span>
    </>
  );
}
