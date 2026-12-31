// One value of a canal. What another day wrote is read, with its day and its dentist; a new one is
// written beside it, and nothing of the old is lost.
import { Badge, Button, Callout, DecimalField, Select, ToggleChip } from '@shifa/ui';
import { type ReactNode, useState } from 'react';
import { TODAY } from '../care/model.ts';
import {
  type Canal,
  earlierOf,
  type FieldId,
  lengthDoubt,
  mm,
  newest,
  todayOf,
  underOf,
  type Value,
} from './model.ts';

export interface FieldProps {
  canal: Canal;
  field: FieldId;
  label: string;
  readOnly: boolean;
  /** `typing`: the letters of one word are one step of «تراجع». */
  onWrite: (v: string, typing?: string) => void;
  /** The older value was wrong: asks why. */
  onWrong: () => void;
}
const from = (v: Value) => `${v.by}، في ${v.day}`;

/** Under a value: whose it is, and the one that stood before it. */
export function Under({
  canal,
  field,
  shown,
  readOnly,
  onWrong,
}: Pick<FieldProps, 'canal' | 'field' | 'readOnly' | 'onWrong'> & {
  shown: (v: string) => string;
}) {
  const now = newest(canal, field);
  const old = underOf(canal, field);
  if (now?.fixes)
    return (
      <span className="k-under text-caption text-text-muted">
        <Badge tone="info">تصحيح</Badge>
        {` كان ${shown(canal.has[field]?.[1]?.v ?? '')}. السبب: ${now.fixes}`}
      </span>
    );
  if (!old) return null;
  return (
    <span className="k-under text-caption text-text-muted">
      {`قبله ${shown(old.v)}، ${from(old)}`}
      {readOnly ? null : (
        <Button size="sm" variant="ghost" onClick={onWrong}>
          القديم خطأ
        </Button>
      )}
    </span>
  );
}

function Frame({
  canal,
  field,
  label,
  readOnly,
  onWrong,
  shown,
  children,
}: Omit<FieldProps, 'onWrite'> & {
  shown: (v: string) => string;
  children: (close: () => void) => ReactNode;
}) {
  const now = newest(canal, field);
  const [open, setOpen] = useState(false);
  const old = now !== undefined && now.day !== TODAY;
  if (readOnly || (old && !open))
    return (
      <div className="k-value">
        <span className="text-caption text-text-muted">{label}</span>
        <span className="k-now">
          <b>{now ? shown(now.v) : 'لم يُذكر'}</b>
          {readOnly ? null : (
            <Button
              size="sm"
              variant="ghost"
              aria-label={`قيمة جديدة: ${label}`}
              onClick={() => {
                setOpen(true);
              }}
            >
              غيّر
            </Button>
          )}
        </span>
        {now && old ? (
          <span className="text-caption text-text-muted">{from(now)}</span>
        ) : (
          <Under canal={canal} field={field} shown={shown} readOnly={readOnly} onWrong={onWrong} />
        )}
      </div>
    );
  return (
    <div className="k-value">
      {children(() => {
        setOpen(false);
      })}
      <Under canal={canal} field={field} shown={shown} readOnly={readOnly} onWrong={onWrong} />
    </div>
  );
}

/** A length: its own words when it cannot be. */
export function Length(props: FieldProps) {
  const { canal, field, label, onWrite } = props;
  const [left, setLeft] = useState(true);
  const v = todayOf(canal, field);
  const doubt = left ? lengthDoubt(v) : undefined;
  return (
    <Frame {...props} shown={mm}>
      {(close) => (
        <>
          {/* biome-ignore lint/a11y/noStaticElementInteractions: it only hears that the field was left */}
          <div
            onFocus={() => {
              setLeft(false);
            }}
            onBlur={() => {
              setLeft(true);
              if (v === '') close();
            }}
          >
            <DecimalField
              label={label}
              unit="مم"
              scale={1}
              value={v}
              onValueChange={(next) => {
                onWrite(next, `${canal.id}-${field}`);
              }}
            />
          </div>
          {doubt ? (
            <Callout
              tone="warning"
              {...(doubt.meant === undefined
                ? {}
                : {
                    action: (
                      <Button
                        size="sm"
                        onClick={() => {
                          onWrite(doubt.meant ?? '');
                        }}
                      >
                        {`اجعله ${mm(doubt.meant)}`}
                      </Button>
                    ),
                  })}
            >
              {doubt.ask}
            </Callout>
          ) : null}
        </>
      )}
    </Frame>
  );
}
export function Choose(props: FieldProps & { items: readonly string[] }) {
  const { canal, field, label, items, onWrite } = props;
  return (
    <Frame {...props} shown={(v) => `\u2066${v}\u2069`}>
      {() => (
        <Select
          label={label}
          items={items.map((v) => ({ value: v, label: v }))}
          value={todayOf(canal, field) || null}
          onValueChange={(v) => {
            onWrite(v ?? '');
          }}
        />
      )}
    </Frame>
  );
}

/** Words offered as chips, and one may be typed over nothing: pressed again it is taken off. */
export function Chips({
  label,
  options,
  value,
  many = false,
  quiet,
  onValue,
}: {
  label: string;
  options: readonly string[];
  value: string;
  many?: boolean;
  /** Beside the label: whose value it is. */
  quiet?: string | undefined;
  onValue: (v: string) => void;
}) {
  const on = value ? value.split('، ') : [];
  return (
    <div role="group" aria-label={label} className="c-field">
      <span className="text-caption text-text-muted">{quiet ? `${label} · ${quiet}` : label}</span>
      <div className="c-says">
        {options.map((o) => (
          <ToggleChip
            key={o}
            pressed={on.includes(o)}
            onClick={() => {
              const next = on.includes(o) ? on.filter((x) => x !== o) : many ? [...on, o] : [o];
              onValue(next.join('، '));
            }}
          >
            {o}
          </ToggleChip>
        ))}
      </div>
    </div>
  );
}

/** Words of one canal. What an earlier visit wrote is told beside the name and is never shown as
 * pressed: a press is always a word of today. */
export function Say({
  options,
  ...props
}: Omit<FieldProps, 'readOnly'> & { options: readonly string[] }) {
  const { canal, field, label, onWrite, onWrong } = props;
  const old = earlierOf(canal, field);
  return (
    <div className="k-value">
      <Chips
        label={label}
        options={options}
        value={todayOf(canal, field)}
        quiet={old ? `آخر مرة: ${old.v}، في ${old.day}` : undefined}
        onValue={onWrite}
      />
      <Under canal={canal} field={field} shown={(v) => v} readOnly={false} onWrong={onWrong} />
    </div>
  );
}
