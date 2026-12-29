// What of the reading lies over the page (slice B-01-07): the choice of a day, the history of a tooth, a
// photo to add, the paper, and the explanation for the patient. One place for the visit and the chart.
import { tellAll } from '@shifa/dental-chart';
import { PhotoDialog } from '../files/photo-dialog.tsx';
import type { PhotosOf } from './film.tsx';
import { History } from './history.tsx';
import { DayDialog } from './old-day.tsx';
import { PrintDialog } from './print-dialog.tsx';
import type { DentalText } from './text.ts';
import { ToldDialog } from './told-dialog.tsx';
import { ToldRoom } from './told-room.tsx';
import { listenerOf, type Reading } from './use-reading.ts';

/** Whose mouth is read, and where. */
export interface ReadSubject extends PhotosOf {
  readonly sex: 'male' | 'female';
  /** Whose paper it is; null: not known yet, nothing is printed. */
  readonly branchId: string | null;
  /** Photos are added from here: in a visit that takes them. */
  readonly adds: boolean;
}

export const toldOf = (reading: Reading, subject: ReadSubject) => {
  const { mouth, read } = reading.page.view;
  return mouth === null ? [] : tellAll(mouth, listenerOf(read?.ageYears ?? null, subject.sex));
};

export function ReadingOver({
  reading,
  subject,
  text,
  onDay,
}: {
  reading: Reading;
  subject: ReadSubject;
  text: DentalText;
  /** An old day comes into view: what was begun on the mouth of today is put down. */
  onDay: () => void;
}) {
  const { live, page, day, open, telling } = reading;
  const { mouth, read } = page.view;
  const close = () => {
    reading.setOpen(null);
  };
  if (telling !== null)
    return (
      <ToldRoom
        telling={telling}
        inVisit={subject.visitId !== null}
        text={text}
        onClose={() => {
          reading.setTelling(null);
        }}
      />
    );
  if (open === null || mouth === null || read === null || live.view.mouth === null) return null;
  switch (open.kind) {
    case 'day':
      return (
        <DayDialog
          mouth={live.view.mouth}
          today={read.today}
          text={text}
          onDay={(next) => {
            onDay();
            reading.goTo(next);
            close();
          }}
          onClose={close}
        />
      );
    case 'history':
      return (
        <History
          n={open.tooth}
          mouth={mouth}
          view={page.view}
          day={day}
          of={subject}
          text={text}
          onClose={close}
        />
      );
    case 'photo':
      return subject.visitId === null ? null : (
        <PhotoDialog
          patientId={subject.patientId}
          name={subject.name}
          visitId={subject.visitId}
          zone={subject.zone}
          teeth={live.view.mouth.teeth}
          tooth={open.tooth}
          onClose={close}
        />
      );
    case 'print':
      return subject.branchId === null ? null : (
        <PrintDialog
          tenantId={subject.tenantId}
          patientId={subject.patientId}
          branchId={subject.branchId}
          day={day ?? read.today}
          isReady={page.online && !live.saver.unsaved}
          text={text}
          onClose={close}
        />
      );
    case 'told':
      return (
        <ToldDialog
          mouth={mouth}
          all={toldOf(reading, subject)}
          text={text}
          onStart={(list) => {
            close();
            reading.setTelling({ mouth, list, first: null });
          }}
          onClose={close}
        />
      );
  }
}
