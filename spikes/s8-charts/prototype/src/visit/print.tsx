// The mouth on paper: an issued document of A-08, for the patient. Marks differ by pattern and not
// only by colour, so that a black and white printer says the same.
import {
  Button,
  Callout,
  Dialog,
  DialogContent,
  DocumentPreview,
  SegmentedControl,
} from '@shifa/ui';
import { useState } from 'react';
import { drawn } from './drawn.ts';
import { DOCTOR } from './examples.ts';
import { FlatMouth } from './flat-mouth.tsx';
import { type Mouth, TODAY } from './mouth.ts';
import type { Listener } from './tell.ts';
import { patientTeeth, patientWide } from './tell.ts';

export interface Issued {
  number: string;
  mouth: Mouth;
  day: string;
}
const QUIET = { chosen: undefined, also: [], picked: [] } as const;
const KEY = [
  ['found', 'يحتاج علاجًا'],
  ['has', 'عولج من قبل'],
  ['plan', 'علاج مخطط له'],
  ['out', 'قلع مخطط له: إشارة على سن كامل'],
  ['gone', 'سن مقلوع: إشارة على سن فارغ'],
  ['grey', 'سن غير موجود: رمادي'],
] as const;

export function PaperMarks() {
  return (
    <svg aria-hidden="true" className="absolute size-0">
      <defs>
        <pattern id="paper-has" width="12" height="12" patternUnits="userSpaceOnUse">
          <rect width="12" height="12" fill="#dfe9f8" />
          <circle cx="4" cy="4" r="2.6" fill="#1f5fbf" />
        </pattern>
      </defs>
    </svg>
  );
}

function Sheet({
  mouth,
  name,
  file,
  to,
  day,
  number,
}: {
  mouth: Mouth;
  name: string;
  file: string;
  to: Listener;
  day: string;
  number: string | undefined;
}) {
  const teeth = patientTeeth(mouth, to);
  const wide = patientWide(mouth);
  return (
    <div className="v-paper" dir="rtl">
      <header>
        <div>
          <b>مجمع النجار الطبي</b>
          <span>{`${DOCTOR} · طب الأسنان`}</span>
        </div>
        <div>
          <span>{number ?? 'معاينة، لم تصدر بعد'}</span>
          <span>{`الفم في ${day}`}</span>
          <span>{number ? `صدرت في ${TODAY}` : `تصدر بتاريخ ${TODAY}`}</span>
        </div>
      </header>
      <h2>مخطط الأسنان</h2>
      <p>{`${name} · ملف ${file}`}</p>
      <div className="mouth">
        <FlatMouth chart={drawn(mouth)} view={QUIET} signs={{}} press={() => undefined} />
      </div>
      <ul className="v-key">
        {KEY.map(([k, words]) => (
          <li key={k} data-key={k}>
            {words}
          </li>
        ))}
      </ul>
      {teeth.length + wide.length === 0 ? <p>لا شيء مسجّل على الأسنان.</p> : null}
      <ol>
        {wide.map((w) => (
          <li key={w.text}>
            <b>الفم: </b>
            {w.text}
          </li>
        ))}
        {teeth.map((t) => (
          <li key={t.n}>
            <b>{`${String(t.n)}، ${t.place}: `}</b>
            {[
              ...t.has,
              ...t.found,
              ...(t.plan.length > 0 ? [`مخطط له: ${t.plan.join('، ')}`] : []),
            ].join('. ')}
          </li>
        ))}
      </ol>
      <footer>صدرت من شفاء. تبيّن هذه الورقة ما سُجّل حتى تاريخها.</footer>
    </div>
  );
}

export function PrintDialog({
  mouth,
  name,
  file,
  to,
  day,
  issued,
  fresh = false,
  online,
  onIssue,
  onClose,
}: {
  mouth: Mouth;
  name: string;
  file: string;
  to: Listener;
  day: string;
  /** The kept copy, opened again; undefined before one is issued. */
  issued: Issued | undefined;
  /** It was issued a moment ago. */
  fresh?: boolean;
  online: boolean;
  onIssue: () => void;
  onClose: () => void;
}) {
  const [grey, setGrey] = useState(false);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={issued ? `مخطط الأسنان ${issued.number}` : 'طباعة مخطط الأسنان'}
        description={
          issued
            ? 'هذه النسخة محفوظة كما صدرت، ولا يغيّرها ما يُسجَّل بعدها.'
            : 'ورقة للمريض: الفم، ومعنى العلامات، وقائمة بما على كل سن.'
        }
        closeLabel="إغلاق"
        className="v-wide"
      >
        <div className="v-form">
          {issued && fresh ? (
            <Callout tone="success" title={`صدرت الورقة ${issued.number} وأُرسلت إلى الطابعة`}>
              تجدها دائمًا في «الأوراق الصادرة».
            </Callout>
          ) : null}
          <SegmentedControl
            aria-label="لون الطباعة"
            items={[
              { value: 'colour', label: 'ملوّن' },
              { value: 'grey', label: 'أبيض وأسود' },
            ]}
            value={grey ? 'grey' : 'colour'}
            onValueChange={(v) => {
              setGrey(v === 'grey');
            }}
          />
          <DocumentPreview label="ورقة مخطط الأسنان" size="a4" wide blackWhite={grey}>
            <Sheet
              mouth={issued?.mouth ?? mouth}
              name={name}
              file={file}
              to={to}
              day={issued?.day ?? day}
              number={issued?.number}
            />
          </DocumentPreview>
          <div className="v-acts v-foot">
            <Button
              variant={issued ? 'secondary' : 'primary'}
              startIcon="printer"
              disabled={!online}
              onClick={onIssue}
            >
              {issued ? 'اطبع نسخة أخرى' : 'أصدر واطبع'}
            </Button>
            {online ? null : (
              <span className="text-caption text-text-muted">
                الطباعة تنتظر عودة الشبكة ووصول ما سجّلته.
              </span>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
