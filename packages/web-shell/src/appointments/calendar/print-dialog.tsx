// «طباعة قائمة اليوم» (slice A-04-07 part 4; improvement 8): a dialog (all doctors or one; «رقم
// الهاتف» off by default and offered only with `appointments.manage`), then the day read again for
// the sheet (`includePhone` a flag) and the browser's print. A light sheet per doctor with an empty
// «حضر» column, shown only when printing; nothing is stored, the answer stays in this component.
import type { Schemas } from '@shifa/api-client-ts';
import { Button, Callout, Checkbox, Dialog, DialogContent, Radio, RadioGroup } from '@shifa/ui';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { nationalPhone } from '../../patients/format.ts';
import { useShell } from '../../providers.tsx';
import { longDay, useAppointmentText } from '../text.ts';
import { wallClock } from '../time.ts';
import { readDay } from './reads.ts';

export function PrintDialog({
  branchId,
  date,
  doctors,
  canPhone,
  onClose,
}: {
  branchId: string;
  date: string;
  doctors: readonly { memberId: string; name: string }[];
  canPhone: boolean;
  onClose: () => void;
}) {
  const text = useAppointmentText();
  const { shell } = useShell();
  const [who, setWho] = useState('all');
  const [phone, setPhone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [sheet, setSheet] = useState<Schemas['CalendarDay'] | null>(null);

  async function print() {
    setBusy(true);
    setFailed(false);
    try {
      const day = await readDay(
        shell.api,
        { branchId, date, doctorId: who === 'all' ? null : who, groupBy: 'doctor' },
        canPhone && phone,
      );
      setSheet(day);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (sheet) window.print();
  }, [sheet]);

  return (
    <>
      <Dialog
        open
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
      >
        <DialogContent
          title={text('printTitle')}
          description={text('printNote')}
          closeLabel={text('close')}
        >
          <div className="flex flex-col gap-4">
            <RadioGroup label={text('printWho')} value={who} onValueChange={setWho}>
              <Radio value="all">{text('printAll')}</Radio>
              {doctors.map((d) => (
                <Radio key={d.memberId} value={d.memberId}>
                  {d.name}
                </Radio>
              ))}
            </RadioGroup>
            {canPhone && (
              <Checkbox
                checked={phone}
                onCheckedChange={setPhone}
                description={text('printPhoneHint')}
              >
                {text('printPhone')}
              </Checkbox>
            )}
            {failed && <Callout tone="danger">{text('printError')}</Callout>}
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={onClose}>
                {text('cancel')}
              </Button>
              <Button
                variant="primary"
                startIcon="printer"
                loading={busy}
                onClick={() => void print()}
              >
                {text('printDo')}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      {sheet && <PrintSheet day={sheet} withPhone={canPhone && phone} />}
    </>
  );
}

const PRINT_ONLY = '@media print { body > :not([data-print-root]) { display: none !important; } }';

/** The sheet: on paper only (`print:` shows it, the screen never does). */
function PrintSheet({ day, withPhone }: { day: Schemas['CalendarDay']; withPhone: boolean }) {
  const text = useAppointmentText();
  const zone = day.timeZone;
  const cell = 'border border-border-default px-2 py-1 text-start';
  return createPortal(
    <div
      data-testid="print-sheet"
      data-print-root=""
      data-theme="light"
      className="hidden bg-bg-surface text-text-default print:block"
    >
      {/* On paper only this sheet: the app around it is left out. */}
      <style>{PRINT_ONLY}</style>
      <h1 className="m-0 text-heading-sm">
        {text('printSheetTitle', { day: longDay(text, day.date) })}
      </h1>
      {day.doctors.map((d) => {
        const rows = [
          ...d.appointments.map((a) => ({
            id: a.id,
            time: wallClock(a.start, zone),
            name: a.patient.displayName,
            file: String(a.patient.fileNumber),
            type: a.type.name,
            phone: a.patient.contactPhone,
          })),
          ...d.queues.flatMap((q) =>
            q.numbers.map((n) => ({
              id: n.appointmentId,
              time: `~${wallClock(n.expectedAt, zone)}`,
              name: `${text('printNumber', { number: n.number })} · ${n.patientName}`,
              file: '',
              type: text('queueLabel'),
              phone: undefined,
            })),
          ),
        ];
        return (
          <section key={d.memberId} className="mt-4">
            <h2 className="m-0 text-body font-semibold">{d.name}</h2>
            <table className="w-full border-collapse text-data">
              <thead>
                <tr>
                  <th className={cell}>{text('colTime')}</th>
                  <th className={cell}>{text('colPatient')}</th>
                  <th className={cell}>{text('printFile')}</th>
                  <th className={cell}>{text('colType')}</th>
                  {withPhone && <th className={cell}>{text('printPhone')}</th>}
                  <th className={cell}>{text('printAttended')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className={cell}>{r.time}</td>
                    <td className={cell}>{r.name}</td>
                    <td className={cell}>{r.file}</td>
                    <td className={cell}>{r.type}</td>
                    {withPhone && (
                      <td className={cell} dir="ltr">
                        {r.phone === undefined ? '' : nationalPhone(r.phone)}
                      </td>
                    )}
                    <td className={cell} />
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        );
      })}
    </div>,
    document.body,
  );
}
