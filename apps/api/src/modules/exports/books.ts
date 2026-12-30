// The archive's Excel books (spec A-12 criterion 34): «المرضى», «المواعيد», «الزيارات», «الفواتير» and
// «المقبوضات», with names in place of ids, for a person to open and read. The tables' CSV files hold
// everything; a book holds what is read. From the same snapshot; a long book goes on in another file.
import { setImmediate } from 'node:timers/promises';
import type { Currency } from '@shifa/money';
import { type SQL, sql } from 'drizzle-orm';
import writeExcel, { type Cell, type Row } from 'write-excel-file/node';
import { amountCell, dayCell, headCell, momentCell, textCell } from '../../platform/excel-cells.ts';
import type { Snapshot, TextRow } from './snapshot.ts';
import { CODE_WORDS } from './words-codes.ts';

/** Of one file: a sheet is built in one go on the main thread, about a second at this many. */
const BOOK_ROWS = 25_000;

type Kind =
  | { readonly as: 'text' | 'day' | 'count' }
  /** A moment, by the clock of the row's branch (`zone`). */
  | { readonly as: 'moment' }
  /** An amount with its currency (`currency`) in a column after it. */
  | { readonly as: 'money' }
  /** A code of the dictionary's `table.column`. */
  | { readonly as: 'code'; readonly of: string };

interface BookColumn {
  readonly key: string;
  readonly label: string;
  readonly kind: Kind;
}

export interface Book {
  readonly name: string;
  readonly columns: readonly BookColumn[];
  /** Selects every column's key as text, with `zone` and `currency` where a column needs them. */
  readonly rows: SQL;
}

const words = (key: string, label: string): BookColumn => ({ key, label, kind: { as: 'text' } });
const day = (key: string, label: string): BookColumn => ({ key, label, kind: { as: 'day' } });
const count = (key: string, label: string): BookColumn => ({ key, label, kind: { as: 'count' } });
const moment = (key: string, label: string): BookColumn => ({
  key,
  label,
  kind: { as: 'moment' },
});
const money = (key: string, label: string): BookColumn => ({ key, label, kind: { as: 'money' } });
const code = (key: string, label: string, of: string): BookColumn => ({
  key,
  label,
  kind: { as: 'code', of },
});

const fullName = sql.raw(`concat_ws(' ', p.given_name, p.father_name, p.family_name)`);
const PATIENT = [count('file_number', 'رقم الملف'), words('patient', 'المريض')];
const FROM_PATIENT = sql`p.file_number::text as file_number, ${fullName} as patient`;
const mine = (alias: string) => sql.raw(`${alias}.tenant_id = current_tenant_id()`);
const iso = (column: string, as: string) =>
  sql.raw(`to_char(${column} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as ${as}`);
const numbered = (alias: string) =>
  sql.raw(`${alias}.number_year::text || '-' || lpad(${alias}.number::text, 6, '0') as number`);

export const BOOKS: readonly Book[] = [
  {
    name: 'المرضى',
    columns: [
      ...PATIENT,
      words('mother_name', 'اسم الأم'),
      code('sex', 'الجنس', 'patient.sex'),
      day('birth_date', 'تاريخ الولادة'),
      words('contact_phone', 'الهاتف'),
      words('second_phone', 'هاتف ثانٍ'),
      words('doctors', 'الأطباء المعالجون'),
      words('branch', 'فرع التسجيل'),
      words('previous_file_number', 'رقم الملف القديم'),
      code('state', 'الحالة', 'patient.state'),
      moment('created_at', 'وقت التسجيل'),
    ],
    rows: sql`
      select ${FROM_PATIENT}, p.mother_name, p.sex, p.birth_date::text as birth_date,
             p.contact_phone, p.second_phone, b.name as branch, p.previous_file_number, p.state,
             ${iso('p.created_at', 'created_at')}, b.time_zone as zone,
             (select string_agg(m.display_name, '، ' order by d.added_at)
                from patient_treating_doctor d
                join membership m on m.tenant_id = d.tenant_id and m.id = d.member_id
               where d.tenant_id = p.tenant_id and d.patient_id = p.id) as doctors
        from patient p
        left join branch b on b.tenant_id = p.tenant_id and b.id = p.registered_branch_id
       where ${mine('p')}
       order by p.file_number, p.id`,
  },
  {
    name: 'المواعيد',
    columns: [
      moment('starts_at', 'الموعد'),
      ...PATIENT,
      words('doctor', 'الطبيب'),
      words('type', 'نوع الموعد'),
      words('branch', 'الفرع'),
      words('room', 'الغرفة'),
      code('status', 'الحالة', 'appointment.status'),
      code('approval', 'موافقة العيادة على الطلب', 'appointment.approval'),
      code('source', 'المصدر', 'appointment.source'),
      count('queue_number', 'الرقم في الدور'),
      code('cancel_reason', 'سبب الإلغاء', 'appointment.cancel_reason'),
      words('note', 'ملاحظة'),
    ],
    rows: sql`
      select ${FROM_PATIENT}, ${iso('a.starts_at', 'starts_at')}, b.time_zone as zone,
             m.display_name as doctor, t.name as type, b.name as branch, r.name as room, a.status,
             a.approval, a.source, a.queue_number::text as queue_number, a.cancel_reason, a.note
        from appointment a
        join patient p on p.tenant_id = a.tenant_id and p.id = a.patient_id
        join membership m on m.tenant_id = a.tenant_id and m.id = a.member_id
        join branch b on b.tenant_id = a.tenant_id and b.id = a.branch_id
        join appointment_type t on t.tenant_id = a.tenant_id and t.id = a.type_id
        left join room r on r.tenant_id = a.tenant_id and r.id = a.room_id
       where ${mine('a')} and a.move_of_id is null
       order by a.starts_at, a.id`,
  },
  {
    name: 'الزيارات',
    columns: [
      moment('created_at', 'وقت الزيارة'),
      ...PATIENT,
      words('doctor', 'الطبيب'),
      words('type', 'نوع الموعد'),
      words('branch', 'الفرع'),
      code('state', 'الحالة', 'visit.state'),
      moment('signed_at', 'وقت التوقيع'),
      moment('discarded_at', 'وقت إلغاء المسودة'),
      words('services', 'الخدمات'),
      moment('follow_up', 'موعد المراجعة'),
    ],
    rows: sql`
      select ${FROM_PATIENT}, ${iso('v.created_at', 'created_at')}, b.time_zone as zone,
             m.display_name as doctor, t.name as type, b.name as branch, v.state,
             ${iso('v.signed_at', 'signed_at')}, ${iso('v.discarded_at', 'discarded_at')},
             (select string_agg(s.name, '، ' order by s.position)
                from visit_service s
               where s.tenant_id = v.tenant_id and s.visit_id = v.id) as services,
             (select ${iso('min(a.starts_at)', 'x')}
                from visit_follow_up f
                join appointment a on a.tenant_id = f.tenant_id and a.id = f.appointment_id
               where f.tenant_id = v.tenant_id and f.visit_id = v.id) as follow_up
        from visit v
        join patient p on p.tenant_id = v.tenant_id and p.id = v.patient_id
        join membership m on m.tenant_id = v.tenant_id and m.id = v.doctor_member_id
        join branch b on b.tenant_id = v.tenant_id and b.id = v.branch_id
        join appointment_type t on t.tenant_id = v.tenant_id and t.id = v.type_id
       where ${mine('v')}
       order by v.created_at, v.id`,
  },
  {
    name: 'الفواتير',
    columns: [
      words('number', 'رقم الفاتورة'),
      moment('issued_at', 'وقت الإصدار'),
      ...PATIENT,
      words('doctor', 'الطبيب'),
      words('branch', 'الفرع'),
      code('state', 'الحالة', 'invoice.state'),
      words('services', 'الخدمات'),
      money('subtotal', 'قبل الحسم'),
      money('discount', 'الحسم'),
      money('total', 'المجموع'),
      money('reduced', 'التخفيض'),
      money('paid', 'المدفوع'),
      code('void_reason', 'سبب الإلغاء', 'invoice.void_reason_code'),
    ],
    rows: sql`
      select ${FROM_PATIENT}, ${numbered('i')}, ${iso('i.issued_at', 'issued_at')},
             b.time_zone as zone, m.display_name as doctor, b.name as branch, i.state, i.currency,
             i.subtotal_minor::text as subtotal, i.discount_minor::text as discount,
             i.total_minor::text as total, i.reduced_minor::text as reduced,
             i.paid_minor::text as paid,
             i.void_reason_code as void_reason,
             (select string_agg(l.name, '، ' order by l.position)
                from invoice_line l
               where l.tenant_id = i.tenant_id and l.invoice_id = i.id) as services
        from invoice i
        join patient p on p.tenant_id = i.tenant_id and p.id = i.patient_id
        join membership m on m.tenant_id = i.tenant_id and m.id = i.doctor_member_id
        join branch b on b.tenant_id = i.tenant_id and b.id = i.branch_id
       where ${mine('i')}
       order by i.created_at, i.id`,
  },
  {
    // One line for each amount: a receipt may hold several currencies.
    name: 'المقبوضات',
    columns: [
      words('number', 'رقم الإيصال'),
      moment('created_at', 'الوقت'),
      ...PATIENT,
      words('branch', 'الفرع'),
      words('cashier', 'قبضه'),
      code('kind', 'النوع', 'receipt.kind'),
      code('direction', 'داخل أو خارج', 'receipt_line.direction'),
      money('amount', 'المبلغ'),
      // What came of the patient's credit was received before, on the line that made the credit.
      words('how', 'كيف'),
      words('invoices', 'الفواتير'),
      code('reason', 'سبب الردّ', 'receipt.reason_code'),
      words('note', 'ملاحظة'),
    ],
    rows: sql`
      select ${FROM_PATIENT}, ${numbered('r')}, ${iso('r.created_at', 'created_at')},
             b.time_zone as zone, b.name as branch, m.display_name as cashier, r.kind,
             l.direction, l.currency, l.amount_minor::text as amount, r.reason_code as reason,
             r.note,
             case when l.credit then 'رصيد المريض' when l.non_cash then 'بغير النقد'
                  else 'نقداً' end as how,
             (select string_agg(i.number_year::text || '-' || lpad(i.number::text, 6, '0'), '، '
                                order by x.position)
                from receipt_invoice x
                join invoice i on i.tenant_id = x.tenant_id and i.id = x.invoice_id
               where x.tenant_id = r.tenant_id and x.receipt_id = r.id) as invoices
        from receipt_line l
        join receipt r on r.tenant_id = l.tenant_id and r.id = l.receipt_id
        join patient p on p.tenant_id = r.tenant_id and p.id = r.patient_id
        join membership m on m.tenant_id = r.tenant_id and m.id = r.cashier_member_id
        join branch b on b.tenant_id = r.tenant_id and b.id = r.branch_id
       where ${mine('l')}
       order by r.created_at, r.id, l.position`,
  },
];

function cellsOf({ key, kind }: BookColumn, row: TextRow, zone: string): Row {
  const value = row[key] ?? null;
  if (kind.as === 'money') {
    const currency = row['currency'] ?? null;
    return value === null || currency === null
      ? [null, null]
      : [amountCell(currency as Currency, value), textCell(currency)];
  }
  if (value === null) return [null];
  let cell: Cell;
  if (kind.as === 'day') cell = dayCell(value);
  else if (kind.as === 'moment') cell = momentCell(value, row['zone'] ?? zone);
  else if (kind.as === 'count') cell = { type: Number, value: Number(value) };
  else if (kind.as === 'code') cell = textCell(CODE_WORDS[kind.of]?.[value] ?? value);
  else cell = textCell(value);
  return [cell];
}

function sheetOf({ name, columns }: Book, rows: readonly TextRow[], zone: string) {
  return {
    sheet: name,
    rightToLeft: true,
    data: [
      columns.flatMap((c) =>
        c.kind.as === 'money' ? [headCell(c.label), headCell('العملة')] : [headCell(c.label)],
      ),
      ...rows.map((row) => columns.flatMap((c) => cellsOf(c, row, zone))),
    ],
    columns: columns.flatMap((c) =>
      c.kind.as === 'money' ? [{ width: 16 }, { width: 10 }] : [{ width: 20 }],
    ),
    stickyRowsCount: 1,
  };
}

/** The files of a book, `المرضى.xlsx`, `المرضى-2.xlsx` and on; an empty one has its headings. */
export async function* bookFiles(
  snapshot: Snapshot,
  book: Book,
  zone: string,
): AsyncGenerator<{ name: string; rows: number; bytes: Buffer }> {
  let n = 0;
  const made = async (rows: readonly TextRow[]) => {
    n += 1;
    // The requests that waited get their turn before a sheet holds the thread.
    await setImmediate();
    const bytes = await writeExcel([sheetOf(book, rows, zone)]).toBuffer();
    return { name: `${book.name}${n === 1 ? '' : `-${String(n)}`}.xlsx`, rows: rows.length, bytes };
  };
  let held: TextRow[] = [];
  for await (const page of snapshot.pages<Record<string, string | null>>(book.rows)) {
    held.push(...page);
    if (held.length < BOOK_ROWS) continue;
    yield await made(held);
    held = [];
  }
  if (held.length > 0 || n === 0) yield await made(held);
}
