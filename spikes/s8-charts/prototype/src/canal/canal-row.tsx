// One canal: its state, its working length and its last file in sight, the rest behind one press.
import { Badge, Button, Menu, MenuContent, MenuItem, MenuTrigger, ToggleChip } from '@shifa/ui';
import { useState } from 'react';
import { Line } from '../plans/frame.tsx';
import { Choose, type FieldProps, Length, Say, Under } from './field.tsx';
import {
  CANALS,
  type Canal,
  earlierOf,
  type FieldId,
  latin,
  nameOf,
  newest,
  STATES,
  stateName,
  todayOf,
  valueOf,
  written,
} from './model.ts';

export const FILES = ['15', '20', '25', '30', '35', '40', '45', '50', '55', '60', '80'];
export const TAPERS = ['02', '04', '06', '08', 'متغيّر'];
export const DRUGS = ['هيدروكسيد الكالسيوم', 'كلورهيكسيدين', 'دون دواء'];
export const FILLS = ['قمع واحد', 'تكثيف جانبي', 'تكثيف حراري'];
export const SEALERS = ['سيراميك حيوي', 'راتنج إيبوكسي', 'أكسيد الزنك والأوجينول'];
const FROM = ['حدبة الجهة نفسها', 'أعلى حدبة', 'الحد القاطع', 'حافة الحشوة'];

export function CanalRow({
  canal: c,
  readOnly,
  onCanal,
  onWrong,
  onGone,
}: {
  canal: Canal;
  readOnly: boolean;
  onCanal: (c: Canal, typing?: string) => void;
  /** An older value was wrong. */
  onWrong: (f: FieldId, label: string) => void;
  /** It was no canal. */
  onGone: () => void;
}) {
  const [more, setMore] = useState(false);
  const state = newest(c, 'state');
  const before = earlierOf(c, 'state');
  const lost = state?.v === 'missing';
  const has = Object.entries(c.has).some(([f, all]) => f !== 'state' && all.length > 0);
  const field = (f: FieldId, label: string): FieldProps => ({
    canal: c,
    field: f,
    label,
    // One that was not found takes nothing new; what was measured before stays to be read.
    readOnly: readOnly || lost,
    onWrite: (v, typing) => {
      onCanal(written(c, f, v), typing);
    },
    onWrong: () => {
      onWrong(f, label);
    },
  });
  const chips = (f: FieldId, label: string, options: readonly string[]) => {
    const v = newest(c, f);
    return readOnly || lost ? (
      <div className="k-value">
        <span className="text-caption text-text-muted">{label}</span>
        <b>{v?.v ?? 'لم يُذكر'}</b>
      </div>
    ) : (
      <Say {...field(f, label)} options={options} />
    );
  };
  const noLength = state?.v === 'filled' && valueOf(c, 'length') === '';
  return (
    <li className="c-row k-canal" id={`canal-${c.id}`}>
      <div className="b2-between">
        <h3>
          {nameOf(c)}
          {CANALS[c.name] ? (
            <span className="text-caption text-text-muted">{` · ${latin(c.name)}`}</span>
          ) : null}
        </h3>
        <span className="b2-tags">
          {before && !readOnly ? (
            <Badge>{`كانت «${stateName(before.v)}» في ${before.day}، ${before.by}`}</Badge>
          ) : null}
          {readOnly ? (
            <Badge tone={state?.v === 'filled' ? 'success' : 'neutral'}>
              {stateName(state?.v ?? '')}
            </Badge>
          ) : (
            <Menu
              onAction={() => {
                onGone();
              }}
            >
              <MenuTrigger icon="dots" variant="ghost" aria-label={`خيارات ${nameOf(c)}`} />
              <MenuContent>
                <MenuItem value="gone">ليست قناة</MenuItem>
              </MenuContent>
            </Menu>
          )}
        </span>
      </div>
      {readOnly ? null : (
        <div role="group" aria-label={`حالة ${nameOf(c)}`} className="c-says k-states">
          {STATES.map(([s, words]) => (
            <ToggleChip
              key={s}
              pressed={todayOf(c, 'state') === s}
              onClick={() => {
                onCanal(written(c, 'state', todayOf(c, 'state') === s ? '' : s));
              }}
            >
              {words}
            </ToggleChip>
          ))}
        </div>
      )}
      {readOnly ? null : <Under {...field('state', 'حالة القناة')} shown={stateName} />}
      {lost && !has ? null : (
        <>
          <div className="k-values">
            <Length {...field('length', 'الطول العامل')} />
            <Choose {...field('file', 'آخر مبرد (ISO)')} items={FILES} />
            <Choose {...field('taper', 'الاستدقاق')} items={TAPERS} />
          </div>
          {noLength ? (
            <Line icon="warning" tone="warn">
              حُشيت ولم يُكتب طولها العامل.
            </Line>
          ) : null}
          <div>
            <Button
              size="sm"
              variant="ghost"
              aria-expanded={more}
              onClick={() => {
                setMore(!more);
              }}
            >
              {more ? 'أخفِ بقية القياسات' : 'بقية القياسات والمواد'}
            </Button>
          </div>
          {more ? (
            <div className="c-more bg-bg-surface-raised">
              <div className="k-values">
                <Length {...field('guess', 'الطول التقديري')} />
                <Length {...field('apex', 'بجهاز تحديد الذروة')} />
                <Length {...field('ray', 'بالصورة الشعاعية')} />
              </div>
              {chips('from', 'يُقاس من', FROM)}
              {chips('drug', 'الدواء داخل القناة', DRUGS)}
              {chips('fill', 'طريقة الحشو', FILLS)}
              {chips('sealer', 'المعجون', SEALERS)}
              <Line icon="info">الطول العامل قرارك أنت. لا يُحسب من القياسات الأخرى.</Line>
            </div>
          ) : null}
        </>
      )}
    </li>
  );
}
