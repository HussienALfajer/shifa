// Everything of B-01b that opens over the visit, one on top of the other.
import { Button, Dialog, DialogContent } from '@shifa/ui';
import { DayDialog } from './day-dialog.tsx';
import { PATIENT, type Patient } from './head.tsx';
import { History } from './history.tsx';
import type { Mouth } from './mouth.ts';
import { TODAY } from './mouth.ts';
import { recordedDays } from './past.ts';
import { PhotoDialog } from './photo-dialog.tsx';
import { PrintDialog } from './print.tsx';
import { SendDialog } from './send.tsx';
import { listenerOf, patientWide } from './tell.ts';
import { ToldDialog } from './told-dialog.tsx';
import type { Reading } from './use-reading.ts';

export function ReadingDialogs({
  reading,
  live,
  patient,
  readOnly,
  online,
  account,
  onSave,
}: {
  reading: Reading;
  live: Mouth;
  patient: Patient;
  readOnly: boolean;
  online: boolean;
  account: boolean;
  onSave: (next: Mouth) => void;
}) {
  const { shut } = reading;
  const { name, file } = PATIENT[patient];
  const to = listenerOf(patient);
  return reading.open.map((o) => {
    switch (o.what) {
      case 'day':
        return (
          <DayDialog
            key={o.what}
            days={recordedDays(live)}
            onDay={(d) => {
              reading.setDay(d === TODAY ? undefined : d);
              shut();
            }}
            onClose={shut}
          />
        );
      case 'print':
      case 'issued':
        return (
          <PrintDialog
            key={o.what}
            mouth={reading.mouth}
            name={name}
            file={file}
            to={to}
            day={reading.day ?? TODAY}
            issued={o.what === 'issued' ? o.paper : undefined}
            fresh={o.what === 'issued' && o.fresh === true}
            online={online}
            onIssue={() => {
              if (o.what !== 'print') {
                shut();
                return;
              }
              const paper = reading.issue(reading.mouth, reading.day ?? TODAY);
              reading.swap({ what: 'issued', paper, fresh: true });
            }}
            onClose={shut}
          />
        );
      case 'send':
        return (
          <SendDialog
            key={o.what}
            mouth={live}
            to={to}
            name={name}
            changes={reading.changes}
            account={account}
            again={reading.release.state !== 'none'}
            onSend={() => {
              reading.send();
              shut();
            }}
            onClose={shut}
          />
        );
      case 'told':
        return (
          <ToldDialog
            key={o.what}
            all={reading.all}
            wide={patientWide(reading.mouth)}
            left={reading.left}
            onLeft={reading.setLeft}
            onStart={() => {
              shut();
              o.start();
            }}
            onClose={shut}
          />
        );
      case 'history':
        return (
          <History
            key={o.what}
            mouth={reading.mouth}
            day={reading.day}
            n={o.n}
            onPhoto={(photo) => {
              reading.show({ what: 'photo', photo, fresh: false });
            }}
            onClose={shut}
          />
        );
      case 'photo':
        return (
          <PhotoDialog
            key={o.what}
            photo={o.photo}
            chart={live.chart}
            fresh={o.fresh}
            readOnly={readOnly}
            onSave={(next) => {
              onSave({
                ...live,
                photos: o.fresh
                  ? [...live.photos, next]
                  : live.photos.map((p) => (p.id === next.id ? next : p)),
              });
              shut();
            }}
            onClose={shut}
          />
        );
      case 'note':
        return (
          <Dialog
            key={o.what}
            open
            onOpenChange={(open) => {
              if (!open) shut();
            }}
          >
            <DialogContent
              title="إضافة سجلات الأسنان إلى الملاحظة"
              description="يُضاف هذا النص بعد ما كتبته، ولا يغيّره. تعدّله في الملاحظة كما تشاء."
              closeLabel="إغلاق"
            >
              <div className="v-form">
                <ul className="v-lines">
                  {reading.fresh.map((l) => (
                    <li key={l.text}>{l.text}</li>
                  ))}
                </ul>
                <div className="v-acts">
                  <Button
                    variant="primary"
                    onClick={() => {
                      reading.addToNote(reading.fresh);
                      shut();
                    }}
                  >
                    أضف إلى الملاحظة
                  </Button>
                  <Button variant="ghost" onClick={shut}>
                    ليس الآن
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        );
    }
  });
}
