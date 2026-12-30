// The works of the drawings, and a tooth with what is planned on it.
import { Badge } from '@shifa/ui';
import type { ReactNode } from 'react';
import type { Op } from '../care/before.tsx';
import { Box } from '../plans/ask.tsx';
import type { Chosen } from './other-surgery.tsx';

export const CANAL: Op = {
  kind: 'canal',
  done: false,
  tooth: '46',
  name: 'معالجة لبّية لرحى',
  place: 'الرحى الأولى السفلية اليمنى · التشخيص: التهاب لب غير ردود',
  charge: '60 دولارًا',
  consent: 'signed',
  signed: '20/12/2026',
};
export const PULLS: Op = {
  kind: 'pull',
  done: false,
  tooth: '38',
  name: 'قلع جراحي',
  place: 'الرحى الثالثة السفلية اليسرى (ضرس العقل)',
  charge: '900 ل.ت',
  consent: 'signed',
  signed: '03/01/2027',
  teeth: [{ n: 38, reason: 'انطمار', film: '20/12/2026' }],
};
export const other = (c: Chosen): Op => ({
  kind: 'pull',
  done: false,
  tooth: '',
  name: c.name,
  place: c.place,
  charge: c.price ?? '',
  consent: 'none',
  signed: '',
  words: `${c.name}، ${c.place}`,
});

export function ToothRow({
  title,
  place,
  name,
  badge,
  tone,
  children,
}: {
  title: string;
  place: string;
  name: string;
  badge: string;
  tone: 'info' | 'success' | 'warning' | 'neutral';
  children: ReactNode;
}) {
  return (
    <Box title={title}>
      <p className="text-caption text-text-muted">{place}</p>
      <div className="b2-row">
        <div className="b2-what">
          <b>{name}</b>
          <span className="b2-tags">
            <Badge tone={tone}>{badge}</Badge>
          </span>
        </div>
        <div className="v-acts">{children}</div>
      </div>
    </Box>
  );
}
