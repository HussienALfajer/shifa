// The words of QueueCard in Arabic and English (A-05-01, sheet A05SheetQueueCard).
import type { QueueCardAction, QueueMark, QueueRowAction } from './types.ts';

export interface QueueCardWords {
  card: (doctor: string) => string;
  cardMenu: (doctor: string) => string;
  waiting: string;
  inRoom: string;
  edit: string;
  editDelay: string;
  next: string;
  nextNumber: (n: string) => string;
  finish: string;
  recall: string;
  recallNumber: (n: string) => string;
  recalled: (count: number) => string;
  order: string;
  eta: string;
  first: string;
  expected: string;
  waitingAt: (doctor: string) => string;
  number: (n: string) => string;
  notYet: (count: number) => string;
  appt: string;
  apptAt: (time: string) => string;
  arrive: string;
  arriveFor: (name: string) => string;
  undo: string;
  undoFor: (name: string) => string;
  noShowNumber: string;
  notHere: string;
  notHereFor: (name: string) => string;
  rowMenu: (name: string) => string;
  done: string;
  noShow: string;
  roomToday: string;
  cardAction: Record<QueueCardAction, string>;
  row: (number: string) => Record<QueueRowAction, string>;
  mark: (mark: QueueMark) => string;
  vitals: string;
  vitalsFor: (name: string) => string;
  vitalsTaken: string;
}

export const QUEUE_WORDS: Record<'rtl' | 'ltr', QueueCardWords> = {
  rtl: {
    card: (d) => `دور ${d}`,
    cardMenu: (d) => `إجراءات دور ${d}`,
    vitals: 'العلامات الحيوية',
    vitalsFor: (n) => `العلامات الحيوية: ${n}`,
    vitalsTaken: 'قيست العلامات',
    waiting: 'انتظار',
    inRoom: 'في الغرفة',
    edit: 'تعديل',
    editDelay: 'تعديل التأخير',
    next: 'التالي',
    nextNumber: (n) => `التالي: ${n}`,
    finish: 'إنهاء الحالي',
    recall: 'إعادة نداء',
    recallNumber: (n) => `إعادة نداء ${n}`,
    recalled: (c) => `أُعيد النداء ×${String(c)}`,
    order: 'في الانتظار · بالترتيب',
    eta: 'الوقت المتوقع',
    first: 'التالي',
    expected: 'متوقع',
    waitingAt: (d) => `في الانتظار عند ${d}`,
    number: (n) => `الرقم ${n}`,
    notYet: (c) => `لم يحضروا بعد · ${String(c)}`,
    appt: 'الموعد',
    apptAt: (t) => `الموعد ${t}`,
    arrive: 'حضر',
    arriveFor: (n) => `حضر: ${n}`,
    // The button's name starts with this word (label in name, WCAG 2.5.3).
    undo: 'تراجع',
    undoFor: (n) => `تراجع عن «لم يحضر»: ${n}`,
    noShowNumber: 'لم يحضر',
    notHere: 'لم يصل',
    notHereFor: (n) => `لم يصل: ${n}`,
    rowMenu: (n) => `إجراءات ${n}`,
    done: 'انتهى',
    noShow: 'لم يحضر',
    roomToday: 'الغرفة اليوم',
    cardAction: {
      'walk-in': 'مراجع بدون موعد لهذا الطبيب',
      delay: 'تأخير الطبيب…',
      'back-to-waiting': 'أعِد المريض الحالي للانتظار',
      print: 'طباعة قائمة الطبيب',
    },
    row: (n) => ({
      call: `نادِ ${n} الآن`,
      urgent: 'طارئ: إلى أول الدور',
      move: 'تقديم أو تأخير…',
      skip: 'تخطٍّ: بعد التالي',
      ticket: 'إعادة طباعة التذكرة',
      'no-show': 'لم يحضر',
    }),
    mark: (m) => {
      switch (m.kind) {
        case 'urgent':
          return m.reason ? `طارئ: ${m.reason}` : 'طارئ';
        case 'walk-in':
          return 'بدون موعد';
        case 'over-capacity':
          return 'فوق السعة';
        case 'late':
          return 'متأخر عن موعده';
        case 'no-shows':
          return m.count === 1
            ? 'لم يحضر مرة'
            : m.count === 2
              ? 'لم يحضر مرتين'
              : `لم يحضر ${String(m.count)} مرات`;
        case 'pending-sync':
          return 'بانتظار المزامنة';
        case 'long-wait':
          return `تنتظر منذ ${String(m.minutes)} د`;
        case 'no-show':
          return m.auto ? `لم يحضر · تلقائيًا ${m.auto}` : 'لم يحضر';
        case 'cancel-requested':
          return 'طلب إلغاء';
        case 'unclear-reply':
          return 'رد غير محدد';
        case 'confirmed-whatsapp':
          return 'مؤكد · واتساب';
        case 'self-arrived':
          return `سجّل وصوله بنفسه ${m.at}`;
        case 'online':
          return m.source === 'web' ? 'ويب' : 'تطبيق';
        case 'similar':
          return 'ملف مشابه';
        case 'awaiting-approval':
          return 'ينتظر موافقتك';
      }
    },
  },
  ltr: {
    card: (d) => `${d}'s queue`,
    cardMenu: (d) => `${d}'s queue actions`,
    vitals: 'Vital signs',
    vitalsFor: (n) => `Vital signs: ${n}`,
    vitalsTaken: 'Vitals taken',
    waiting: 'Waiting',
    inRoom: 'In room',
    edit: 'Edit',
    editDelay: 'Edit the delay',
    next: 'Next',
    nextNumber: (n) => `Next: ${n}`,
    finish: 'Finish current',
    recall: 'Call again',
    recallNumber: (n) => `Call ${n} again`,
    recalled: (c) => `called again ×${String(c)}`,
    order: 'Waiting · in order',
    eta: 'Expected',
    first: 'Next',
    expected: 'expected',
    waitingAt: (d) => `Waiting for ${d}`,
    number: (n) => `Number ${n}`,
    notYet: (c) => `Not arrived yet · ${String(c)}`,
    appt: 'Time',
    apptAt: (t) => `Appointment ${t}`,
    arrive: 'Arrived',
    arriveFor: (n) => `Arrived: ${n}`,
    // The sheet's «Undo: arrived» is not in the button's name; axe's label-in-name (WCAG 2.5.3).
    undo: 'Undo no-show',
    undoFor: (n) => `Undo no-show: ${n}`,
    noShowNumber: 'No-show',
    notHere: 'Not here',
    notHereFor: (n) => `Not here: ${n}`,
    rowMenu: (n) => `Actions for ${n}`,
    done: 'Done',
    noShow: 'No-show',
    roomToday: 'Room today',
    cardAction: {
      'walk-in': 'Walk-in for this doctor',
      delay: 'Doctor delay…',
      'back-to-waiting': 'Send the current patient back to waiting',
      print: 'Print the doctor’s list',
    },
    row: (n) => ({
      call: `Call ${n} now`,
      urgent: 'Emergency: to the front',
      move: 'Move up or down…',
      skip: 'Skip: after the next',
      ticket: 'Reprint the ticket',
      'no-show': 'No-show',
    }),
    mark: (m) => {
      switch (m.kind) {
        case 'urgent':
          return m.reason ? `Emergency: ${m.reason}` : 'Emergency';
        case 'walk-in':
          return 'Walk-in';
        case 'over-capacity':
          return 'Over capacity';
        case 'late':
          return 'Late for the appointment';
        case 'no-shows':
          return `No-show ×${String(m.count)}`;
        case 'pending-sync':
          return 'Waiting to sync';
        case 'long-wait':
          return `Waiting ${String(m.minutes)} min`;
        case 'no-show':
          return m.auto ? `No-show · automatic ${m.auto}` : 'No-show';
        case 'cancel-requested':
          return 'Asks to cancel';
        case 'unclear-reply':
          return 'Unclear reply';
        case 'confirmed-whatsapp':
          return 'Confirmed · WhatsApp';
        case 'self-arrived':
          return `Checked in alone ${m.at}`;
        case 'online':
          return m.source === 'web' ? 'Web' : 'App';
        case 'similar':
          return 'Similar file';
        case 'awaiting-approval':
          return 'Awaits your approval';
      }
    },
  },
};
