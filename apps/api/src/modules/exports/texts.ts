// The archive's own words (spec A-12 criteria 34, 36): «اقرأني», the dictionary of tables, columns and
// codes, and the manifest. Built from the export plan and the words beside it alone.
import type { ExportTable, LeftOutTable } from '@shifa/db';
import { BOM, csvFile } from './csv.ts';
import { CODE_WORDS } from './words-codes.ts';
import { columnWords } from './words-columns.ts';
import { softLink } from './words-soft-links.ts';
import { TABLE_WORDS } from './words-tables.ts';

export interface ArchiveFacts {
  readonly clinic: { readonly id: string; readonly name: string };
  readonly madeAt: Date;
  readonly madeBy: string;
  readonly timeZone: string;
  readonly withFiles: boolean;
  readonly clinical: boolean;
}

export interface FileCounts {
  readonly listed: number;
  readonly copied: number;
  readonly unreadable: number;
}

const wordsOf = (table: string): [name: string, about: string] => {
  const [name = table, ...about] = (TABLE_WORDS[table] ?? table).split(': ');
  return [name, about.join(': ')];
};

export const FILE_INDEX_HEAD = [
  'file_id',
  'path',
  'state',
  'purpose',
  'file_name',
  'patient_file_number',
  'patient',
  'about',
  'on_date',
  'mime',
  'bytes',
  'sha256',
] as const;

const INDEX_WORDS: Readonly<Record<(typeof FILE_INDEX_HEAD)[number], string>> = {
  file_id: 'رقم الملف، وبه تشير إليه الجداول',
  path: 'مكان الملف في هذا الأرشيف (فارغ: ليس فيه)',
  state: 'هل الملف في الأرشيف',
  purpose: 'الغرض من الملف',
  file_name: 'الاسم الذي رُفع به',
  patient_file_number: 'رقم ملف المريض',
  patient: 'اسم المريض',
  about: 'ما هو الملف',
  on_date: 'تاريخه',
  mime: 'نوع الملف',
  bytes: 'الحجم بالبايت',
  sha256: 'بصمة الملف SHA-256',
};
const INDEX_CODES: Readonly<Record<string, string>> = {
  copied: 'موجود في الأرشيف',
  not_taken: 'لم يُطلب أخذ الملفات',
  unreadable: 'تعذّرت قراءته من التخزين',
};

export function dictionary(tables: readonly ExportTable[]): { path: string; bytes: Buffer }[] {
  const taken = new Set(tables.map((t) => t.name));
  const links = (table: string, column: ExportTable['columns'][number]): string | null => {
    const link = column.link ? `${column.link.table}.${column.link.column}` : null;
    // A table that is not here has nothing to look up; a person stands in the clinic as a member.
    const to =
      link !== null && taken.has(link.split('.')[0] ?? '') ? link : softLink(table, column.name);
    return to !== null && taken.has(to.split('.')[0] ?? '') ? to : null;
  };
  const codes = tables.flatMap((t) =>
    t.columns.flatMap((c) =>
      Object.entries(CODE_WORDS[`${t.name}.${c.name}`] ?? {}).map(([code, meaning]) => [
        t.name,
        c.name,
        code,
        meaning,
      ]),
    ),
  );
  return [
    {
      path: 'dictionary/tables.csv',
      bytes: csvFile(
        ['table', 'file', 'name', 'about'],
        [
          ...tables.map((t) => [t.name, `csv/${t.name}.csv`, ...wordsOf(t.name)]),
          ['files_index', 'files/index.csv', 'فهرس الملفات', 'كل ملف: ما هو ولمن وأين مكانه'],
        ],
      ),
    },
    {
      path: 'dictionary/columns.csv',
      bytes: csvFile(
        ['table', 'column', 'about', 'type', 'may_be_empty', 'links_to'],
        [
          ...tables.flatMap((t) =>
            t.columns.map((c) => [
              t.name,
              c.name,
              columnWords(t.name, c.name) ?? c.name,
              c.type,
              c.nullable ? 'نعم' : 'لا',
              links(t.name, c),
            ]),
          ),
          ...FILE_INDEX_HEAD.map((name) => [
            'files_index',
            name,
            INDEX_WORDS[name],
            'text',
            'نعم',
            name === 'file_id' ? 'stored_file.id' : null,
          ]),
        ],
      ),
    },
    {
      path: 'dictionary/codes.csv',
      bytes: csvFile(
        ['table', 'column', 'code', 'meaning'],
        [
          ...codes,
          ...Object.entries(INDEX_CODES).map((c) => ['files_index', 'state', ...c]),
          ...Object.entries(CODE_WORDS['stored_file.purpose'] ?? {}).map((c) => [
            'files_index',
            'purpose',
            ...c,
          ]),
        ],
      ),
    },
  ];
}

/** «اقرأني»: what is here and how to read it, for someone who has only this archive. */
export function readme(facts: ArchiveFacts, counts: FileCounts, rows: number): Buffer {
  const { clinic, madeAt, madeBy, timeZone, withFiles, clinical } = facts;
  const lines = [
    `بيانات عيادة: ${clinic.name}`,
    `وقت التصدير: ${madeAt.toISOString()} (توقيت عالمي UTC؛ المنطقة الزمنية للعيادة: ${timeZone})`,
    `طلبه: ${madeBy}`,
    `عدد السطور: ${String(rows)}`,
    '',
    'ما في هذا الأرشيف هو كل ما سجّلته العيادة كما كان في لحظة واحدة. ما كُتب بعد بدء التصدير ليس فيه.',
    '',
    'أين تبدأ',
    '- excel: كتب جاهزة للقراءة، بالأسماء: المرضى والمواعيد والزيارات والفواتير والمقبوضات. الكتاب الطويل يتابع في ملف آخر برقم 2 وما بعده.',
    '- csv: كل الجداول كاملة، ملف لكل جدول. هذه لمن يريد نقل البيانات إلى نظام آخر.',
    '- files: ملفات المرضى والوثائق وصور المصاريف والشعار والتواقيع. index.csv يقول ما هو كل ملف ولمن.',
    '- dictionary: معنى كل جدول وعمود ورمز، وبماذا يرتبط كل عمود.',
    '- manifest.json: عدد سطور كل جدول، وبصمة SHA-256 لكل ملف للتأكد من سلامته.',
    '',
    'كيف تقرأ ملفات csv',
    '- الترميز UTF-8، وبين القيم فاصلة. افتحها ببرنامج جداول أو ببرنامج قواعد بيانات.',
    '- القيم كما هي في النظام دون أي تغيير. إن بدأ نص بعلامة مثل = فقد يعدّه Excel معادلة؛ للقراءة استعمل كتب excel، ففيها النص نص دائماً.',
    '- الأوقات بالتوقيت العالمي UTC. المبالغ التي ينتهي اسم عمودها بكلمة minor بأجزاء المئة من عملتها: قسّمها على 100.',
    '- القيمة الفارغة تعني: لا قيمة. علامتا الاقتباس "" تعنيان: نص فارغ.',
    '- الأعمدة التي تنتهي بـ _id تشير إلى سطر في جدول آخر، والجدول مكتوب في dictionary/columns.csv.',
    '- الأعمدة التي تنتهي بـ _by تحمل رقم المستخدم: ابحث عنه في العمود user_id من membership.csv. قد يكون من فعل ذلك من خارج العيادة، كالدعم.',
    '- أسماء الأحداث في audit_event والقيم المكتوبة بصيغة JSON بالإنكليزية كما يحفظها النظام.',
    '',
    'ما ليس فيه',
    '- كلمات السر ورموز الدخول ومفاتيح التشفير، وما يخص المنصة أو عيادات أخرى. السبب لكل جدول في manifest.json.',
    ...(clinical
      ? []
      : [
          '- السجل الطبي: من طلب التصدير لا يملك صلاحية الاطلاع على الملاحظات الطبية، فلم تؤخذ الملاحظات ولا التشخيصات ولا الوصفات ولا الوثائق ولا مرفقات المرضى.',
        ]),
    ...(withFiles
      ? []
      : ['- الملفات نفسها: طُلب التصدير دونها. files/index.csv يذكر كل ملف وبصمته.']),
    ...(counts.unreadable === 0
      ? []
      : [
          `- ملفات تعذّرت قراءتها من التخزين: ${String(counts.unreadable)}. هي مذكورة في files/index.csv بالحالة unreadable.`,
        ]),
    '',
    'هذه بيانات مرضى. احفظ الأرشيف وكلمة سره في مكان آمن، ولا ترسلهما معاً.',
    '',
  ];
  return Buffer.from(BOM + lines.join('\r\n'), 'utf8');
}

export interface ManifestEntry {
  readonly path: string;
  readonly bytes: number;
  readonly sha256: string;
  /** Of a table or a book. */
  readonly rows?: number;
}

/** Without the manifest itself, which cannot hold its own hash. */
export function manifest(
  { clinic, madeAt, withFiles, clinical }: ArchiveFacts,
  tables: readonly ExportTable[],
  leftOut: readonly LeftOutTable[],
  counts: FileCounts,
  entries: readonly ManifestEntry[],
): Buffer {
  const body = {
    format: 1,
    clinic,
    madeAt: madeAt.toISOString(),
    withFiles,
    clinical,
    files: counts,
    entries,
    leftOut: {
      tables: leftOut,
      columns: tables.flatMap((t) =>
        t.omitted.map(({ name, reason }) => ({ table: t.name, column: name, reason })),
      ),
    },
  };
  return Buffer.from(JSON.stringify(body, null, 2), 'utf8');
}
