// Shifa's prescription templates, «قوالب شفاء» (spec A-08 criteria 2, 45, 58; CLN-37; slice
// A-08-02), versions in code, oldest first: common adult doses a doctor copies and then edits; no
// line is ever prescribed by itself. Lines name drugs of the drug list by id, so clinics never see
// a template while the drug list is hidden, and see any only once a named pharmacist's or doctor's
// review is recorded and it is enabled. An `id` keeps its meaning. A published version is never
// edited: a change adds one after it.

/** What `amount` counts (an i18n key). */
export type DoseUnit =
  | 'tablet'
  | 'capsule'
  | 'ml'
  | 'drop'
  | 'puff'
  | 'spray'
  | 'sachet'
  | 'suppository'
  | 'application'
  | 'injection'
  | 'mg'
  | 'iu';

export interface TemplateDose {
  /** A decimal, as text. */
  readonly amount: string;
  readonly unit: DoseUnit;
  /** `value`: times a day, or the hours between; null with `once`. */
  readonly frequency: {
    readonly kind: 'perDay' | 'everyHours' | 'once';
    readonly value: number | null;
  };
  readonly asNeeded: boolean;
  readonly timing: 'before' | 'with' | 'after' | 'bedtime' | 'none';
  /** `count` is null with `ongoing`. */
  readonly duration: {
    readonly unit: 'day' | 'week' | 'month' | 'ongoing';
    readonly count: number | null;
  };
}

export interface RxTemplateLine {
  readonly drugId: string;
  readonly dose: TemplateDose;
  readonly note: string | null;
}

export interface RxTemplate {
  readonly id: string;
  readonly nameAr: string;
  readonly lines: readonly RxTemplateLine[];
}

export interface RxTemplateList {
  /** Shown as «2026.1». */
  readonly version: string;
  readonly items: readonly RxTemplate[];
}

interface Extra {
  readonly timing?: TemplateDose['timing'];
  readonly asNeeded?: boolean;
  readonly note?: string;
}

const line = (
  drugId: string,
  [amount, unit]: readonly [string, DoseUnit],
  [kind, value]: readonly [TemplateDose['frequency']['kind'], number | null],
  [count, durationUnit]: readonly [number | null, TemplateDose['duration']['unit']],
  { timing = 'none', asNeeded = false, note }: Extra = {},
): RxTemplateLine => ({
  drugId,
  dose: {
    amount,
    unit,
    frequency: { kind, value },
    asNeeded,
    timing,
    duration: { unit: durationUnit, count },
  },
  note: note ?? null,
});

const daily = (times: number) => ['perDay', times] as const;
const every = (hours: number) => ['everyHours', hours] as const;
const ONCE = ['once', null] as const;
const days = (count: number) => [count, 'day'] as const;
const weeks = (count: number) => [count, 'week'] as const;
const ONGOING = [null, 'ongoing'] as const;
const TABLET = ['1', 'tablet'] as const;
const CAPSULE = ['1', 'capsule'] as const;

const FEVER = line('paracetamol-500-mg-tablet', TABLET, every(6), days(3), {
  asNeeded: true,
  note: 'للحرارة أو الألم، ولا تزد عن 8 مضغوطات في اليوم',
});

const template = (id: string, nameAr: string, ...lines: RxTemplateLine[]): RxTemplate => ({
  id,
  nameAr,
  lines,
});

export const RX_TEMPLATES_2026_1: RxTemplateList = {
  version: '2026.1',
  items: [
    template(
      'viral-pharyngitis',
      'التهاب بلعوم فيروسي',
      FEVER,
      line('chlorhexidine-0-12-pct-mouthwash', ['15', 'ml'], daily(2), days(5), {
        timing: 'after',
        note: 'مضمضة ثم تُلفظ',
      }),
    ),
    template(
      'bacterial-pharyngitis',
      'التهاب بلعوم جرثومي',
      line('amoxicillin-500-mg-capsule', CAPSULE, every(12), days(10)),
      FEVER,
    ),
    template(
      'common-cold',
      'رشح',
      FEVER,
      line('sodium-chloride-0-9-pct-nasal-spray', ['2', 'spray'], daily(4), days(7)),
      line('xylometazoline-0-1-pct-nasal-spray', ['1', 'spray'], daily(2), days(5), {
        asNeeded: true,
        note: 'لا يُستعمل أكثر من 5 أيام',
      }),
    ),
    template(
      'acute-sinusitis',
      'التهاب جيوب حاد',
      line('amoxicillin-clavulanic-acid-1-g-tablet', TABLET, every(12), days(7), {
        timing: 'with',
      }),
      line('mometasone-50-mcg-dose-nasal-spray', ['2', 'spray'], daily(1), days(14)),
      line('sodium-chloride-0-9-pct-nasal-spray', ['2', 'spray'], daily(4), days(10)),
    ),
    template(
      'allergic-rhinitis',
      'التهاب أنف تحسسي',
      line('loratadine-10-mg-tablet', TABLET, daily(1), days(14)),
      line('mometasone-50-mcg-dose-nasal-spray', ['2', 'spray'], daily(1), weeks(4)),
    ),
    template(
      'urticaria',
      'شرى',
      line('cetirizine-10-mg-tablet', TABLET, daily(1), days(14), { timing: 'bedtime' }),
      line('calamine-8-pct-lotion', ['1', 'application'], daily(3), days(7), { asNeeded: true }),
    ),
    template(
      'acute-bronchitis',
      'التهاب قصبات حاد',
      FEVER,
      line('ambroxol-30-mg-tablet', TABLET, daily(3), days(7), { timing: 'after' }),
    ),
    template(
      'asthma-relief-and-control',
      'ربو: مسعف ووقائي',
      line('salbutamol-100-mcg-dose-inhaler', ['2', 'puff'], every(6), ONGOING, { asNeeded: true }),
      line('budesonide-200-mcg-dose-inhaler', ['1', 'puff'], daily(2), ONGOING, {
        note: 'تمضمض بالماء بعد كل استعمال',
      }),
    ),
    template(
      'gastro-oesophageal-reflux',
      'ارتداد معدي مريئي',
      line('omeprazole-20-mg-capsule', CAPSULE, daily(1), weeks(4), { timing: 'before' }),
      line(
        'sodium-alginate-sodium-bicarbonate-500-mg-267-mg-10-ml-suspension',
        ['10', 'ml'],
        daily(3),
        days(14),
        {
          timing: 'after',
          asNeeded: true,
        },
      ),
    ),
    template(
      'dyspepsia',
      'عسر هضم',
      line('famotidine-20-mg-tablet', TABLET, daily(2), days(14), { timing: 'before' }),
      line('simeticone-40-mg-chewable', TABLET, daily(3), days(7), {
        timing: 'after',
        asNeeded: true,
      }),
    ),
    template(
      'acute-gastroenteritis',
      'التهاب معدة وأمعاء حاد',
      line('oral-rehydration-salts-1-l-sachet', ['1', 'sachet'], daily(2), days(3), {
        note: 'يُحل الكيس في لتر ماء ويُشرب على دفعات',
      }),
      line('ondansetron-4-mg-tablet', TABLET, every(8), days(2), { asNeeded: true }),
    ),
    template(
      'constipation',
      'إمساك',
      line('macrogol-10-g-sachet', ['1', 'sachet'], daily(1), days(14)),
    ),
    template(
      'irritable-bowel',
      'قولون عصبي',
      line('mebeverine-135-mg-tablet', TABLET, daily(3), weeks(4), { timing: 'before' }),
    ),
    template(
      'abdominal-cramps',
      'مغص بطني',
      line('hyoscine-butylbromide-10-mg-tablet', TABLET, daily(3), days(3), { asNeeded: true }),
    ),
    template(
      'uncomplicated-cystitis',
      'التهاب مثانة غير مختلط عند المرأة',
      line('fosfomycin-3-g-sachet', ['1', 'sachet'], ONCE, days(1), {
        timing: 'bedtime',
        note: 'يُحل في كأس ماء بعد إفراغ المثانة',
      }),
    ),
    template(
      'acute-back-pain',
      'ألم ظهر حاد',
      line('ibuprofen-400-mg-tablet', TABLET, daily(3), days(5), { timing: 'after' }),
      line('tizanidine-2-mg-tablet', TABLET, daily(1), days(5), {
        timing: 'bedtime',
        note: 'قد يسبب النعاس',
      }),
    ),
    template(
      'soft-tissue-injury',
      'رض أو التواء',
      line('ibuprofen-400-mg-tablet', TABLET, daily(3), days(5), { timing: 'after' }),
      line('diclofenac-1-pct-gel', ['1', 'application'], daily(3), days(7)),
    ),
    template(
      'dental-pain',
      'ألم سني',
      line('ibuprofen-400-mg-tablet', TABLET, daily(3), days(3), { timing: 'after' }),
      FEVER,
    ),
    template(
      'tension-headache',
      'صداع توتري',
      line('paracetamol-1-g-tablet', TABLET, every(8), days(3), { asNeeded: true }),
    ),
    template(
      'bacterial-conjunctivitis',
      'التهاب ملتحمة جرثومي',
      line('tobramycin-0-3-pct-eye-drops', ['1', 'drop'], every(6), days(7)),
    ),
    template(
      'contact-dermatitis',
      'التهاب جلد تماسي',
      line('hydrocortisone-1-pct-cream', ['1', 'application'], daily(2), days(7)),
      line('cetirizine-10-mg-tablet', TABLET, daily(1), days(7), { timing: 'bedtime' }),
    ),
    template(
      'skin-fungal-infection',
      'فطر جلدي',
      line('clotrimazole-1-pct-cream', ['1', 'application'], daily(2), weeks(4)),
    ),
    template(
      'iron-deficiency-anaemia',
      'فقر دم بعوز الحديد',
      line('ferrous-sulfate-200-mg-tablet', TABLET, daily(1), [3, 'month'], {
        timing: 'before',
        note: 'يُؤخذ مع عصير الليمون أو البرتقال، بعيدًا عن الشاي والحليب',
      }),
    ),
    template(
      'vitamin-d-deficiency',
      'عوز فيتامين د',
      line('cholecalciferol-1000-iu-capsule', ['2', 'capsule'], daily(1), [3, 'month'], {
        timing: 'with',
      }),
    ),
  ],
};

/** Every published version, oldest first. */
export const PUBLISHED_RX_TEMPLATES: readonly RxTemplateList[] = [RX_TEMPLATES_2026_1];
