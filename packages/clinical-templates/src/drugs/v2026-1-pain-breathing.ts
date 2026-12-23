// The drug list 2026.1: pain, joints, breathing and allergy (spec A-08 criterion 1; slice A-08-02).
import { type DrugItem, drug } from './define.ts';

const SPECIAL = { special: true } as const;

const PAIN = [
  ...drug(
    'Paracetamol',
    'باراسيتامول (سيتامول)',
    'paracetamol',
    [
      ['500 mg', 'tablet'],
      ['1 g', 'tablet'],
      ['120 mg/5 mL', 'syrup'],
      ['250 mg/5 mL', 'syrup'],
      ['100 mg/mL', 'oral_drops'],
      ['125 mg', 'suppository'],
      ['250 mg', 'suppository'],
      ['1 g/100 mL', 'injection'],
    ],
    { trade: ['Panadol', 'بنادول'] },
  ),
  ...drug('Paracetamol + Caffeine', 'باراسيتامول + كافئين', 'paracetamol', [
    ['500 mg/65 mg', 'tablet'],
  ]),
  ...drug(
    'Paracetamol + Codeine',
    'باراسيتامول + كودئين',
    'opioids',
    [['500 mg/30 mg', 'tablet']],
    SPECIAL,
  ),
  ...drug('Aspirin', 'أسبرين (حمض أسيتيل الساليسيليك)', 'salicylates', [
    ['81 mg', 'tablet'],
    ['100 mg', 'tablet'],
    ['325 mg', 'tablet'],
  ]),
  ...drug(
    'Ibuprofen',
    'إيبوبروفين',
    'nsaids',
    [
      ['200 mg', 'tablet'],
      ['400 mg', 'tablet'],
      ['600 mg', 'tablet'],
      ['100 mg/5 mL', 'suspension'],
      ['5%', 'gel'],
    ],
    { trade: ['Brufen', 'بروفين'] },
  ),
  ...drug(
    'Diclofenac',
    'ديكلوفيناك',
    'nsaids',
    [
      ['25 mg', 'tablet'],
      ['50 mg', 'tablet'],
      ['100 mg MR', 'tablet'],
      ['50 mg', 'suppository'],
      ['100 mg', 'suppository'],
      ['75 mg/3 mL', 'injection'],
      ['1%', 'gel'],
    ],
    { trade: ['Voltaren', 'فولتارين'] },
  ),
  ...drug('Naproxen', 'نابروكسين', 'nsaids', [
    ['250 mg', 'tablet'],
    ['500 mg', 'tablet'],
  ]),
  ...drug('Ketoprofen', 'كيتوبروفين', 'nsaids', [
    ['100 mg', 'capsule'],
    ['2.5%', 'gel'],
  ]),
  ...drug('Mefenamic acid', 'حمض الميفيناميك', 'nsaids', [['500 mg', 'tablet']], {
    trade: ['Ponstan', 'بونستان'],
  }),
  ...drug('Indometacin', 'إندوميتاسين', 'nsaids', [
    ['25 mg', 'capsule'],
    ['100 mg', 'suppository'],
  ]),
  ...drug('Meloxicam', 'ميلوكسيكام', 'nsaids', [
    ['7.5 mg', 'tablet'],
    ['15 mg', 'tablet'],
  ]),
  ...drug('Piroxicam', 'بيروكسيكام', 'nsaids', [['20 mg', 'capsule']]),
  ...drug('Celecoxib', 'سيليكوكسيب', 'nsaids', [
    ['100 mg', 'capsule'],
    ['200 mg', 'capsule'],
  ]),
  ...drug('Etoricoxib', 'إيتوريكوكسيب', 'nsaids', [
    ['60 mg', 'tablet'],
    ['90 mg', 'tablet'],
    ['120 mg', 'tablet'],
  ]),
  ...drug(
    'Tramadol',
    'ترامادول',
    'opioids',
    [
      ['50 mg', 'capsule'],
      ['100 mg MR', 'tablet'],
      ['100 mg/2 mL', 'injection'],
    ],
    SPECIAL,
  ),
  ...drug('Morphine', 'مورفين', 'opioids', [['10 mg/mL', 'injection']], SPECIAL),
];

const JOINTS_BONES = [
  ...drug('Tizanidine', 'تيزانيدين', 'muscle-relaxants', [
    ['2 mg', 'tablet'],
    ['4 mg', 'tablet'],
  ]),
  ...drug('Baclofen', 'باكلوفين', 'muscle-relaxants', [
    ['10 mg', 'tablet'],
    ['25 mg', 'tablet'],
  ]),
  ...drug('Cyclobenzaprine', 'سيكلوبنزابرين', 'muscle-relaxants', [['10 mg', 'tablet']]),
  ...drug('Orphenadrine + Paracetamol', 'أورفينادرين + باراسيتامول', 'paracetamol', [
    ['35 mg/450 mg', 'tablet'],
  ]),
  ...drug('Methocarbamol', 'ميتوكاربامول', 'muscle-relaxants', [['500 mg', 'tablet']]),
  ...drug('Thiocolchicoside', 'ثيوكولشيكوزيد', 'muscle-relaxants', [['4 mg', 'capsule']]),
  ...drug('Allopurinol', 'ألوبيورينول', 'gout', [
    ['100 mg', 'tablet'],
    ['300 mg', 'tablet'],
  ]),
  ...drug('Febuxostat', 'فيبوكسوستات', 'gout', [
    ['40 mg', 'tablet'],
    ['80 mg', 'tablet'],
  ]),
  ...drug('Colchicine', 'كولشيسين', 'gout', [['0.5 mg', 'tablet']]),
  ...drug('Alendronic acid', 'حمض الأليندرونيك', 'bone', [['70 mg', 'tablet']]),
  ...drug('Risedronate', 'ريزيدرونات', 'bone', [['35 mg', 'tablet']]),
  ...drug('Glucosamine', 'غلوكوزامين', 'bone', [['1500 mg', 'sachet']]),
  ...drug('Methotrexate', 'ميتوتريكسات', 'antirheumatics', [['2.5 mg', 'tablet']]),
  ...drug('Leflunomide', 'ليفلونوميد', 'antirheumatics', [['20 mg', 'tablet']]),
  ...drug('Sulfasalazine', 'سلفاسالازين', 'sulfasalazine', [['500 mg', 'tablet']]),
  ...drug('Sumatriptan', 'سوماتريبتان', 'migraine', [
    ['50 mg', 'tablet'],
    ['100 mg', 'tablet'],
  ]),
  ...drug('Zolmitriptan', 'زولميتريبتان', 'migraine', [['2.5 mg', 'tablet']]),
  ...drug('Flunarizine', 'فلوناريزين', 'migraine', [['5 mg', 'capsule']]),
];

const ALLERGY = [
  ...drug('Loratadine', 'لوراتادين', 'antihistamines', [
    ['10 mg', 'tablet'],
    ['5 mg/5 mL', 'syrup'],
  ]),
  ...drug('Desloratadine', 'ديسلوراتادين', 'antihistamines', [
    ['5 mg', 'tablet'],
    ['2.5 mg/5 mL', 'syrup'],
  ]),
  ...drug('Cetirizine', 'سيتيريزين', 'antihistamines', [
    ['10 mg', 'tablet'],
    ['5 mg/5 mL', 'syrup'],
    ['10 mg/mL', 'oral_drops'],
  ]),
  ...drug('Levocetirizine', 'ليفوسيتيريزين', 'antihistamines', [['5 mg', 'tablet']]),
  ...drug('Fexofenadine', 'فيكسوفينادين', 'antihistamines', [
    ['120 mg', 'tablet'],
    ['180 mg', 'tablet'],
  ]),
  ...drug('Chlorphenamine', 'كلورفينامين', 'antihistamines', [
    ['4 mg', 'tablet'],
    ['2 mg/5 mL', 'syrup'],
  ]),
  ...drug('Diphenhydramine', 'ديفينهيدرامين', 'antihistamines', [['12.5 mg/5 mL', 'syrup']]),
  ...drug('Hydroxyzine', 'هيدروكسيزين', 'antihistamines', [
    ['25 mg', 'tablet'],
    ['10 mg/5 mL', 'syrup'],
  ]),
  ...drug('Ketotifen', 'كيتوتيفين', 'antihistamines', [
    ['1 mg', 'tablet'],
    ['1 mg/5 mL', 'syrup'],
  ]),
];

const BREATHING = [
  ...drug(
    'Salbutamol',
    'سالبوتامول',
    'bronchodilators',
    [
      ['100 mcg/dose', 'inhaler'],
      ['5 mg/mL', 'nebuliser'],
      ['2 mg/5 mL', 'syrup'],
      ['2 mg', 'tablet'],
      ['4 mg', 'tablet'],
    ],
    { trade: ['Ventolin', 'فنتولين'] },
  ),
  ...drug('Ipratropium', 'إبراتروبيوم', 'bronchodilators', [
    ['20 mcg/dose', 'inhaler'],
    ['250 mcg/mL', 'nebuliser'],
  ]),
  ...drug('Tiotropium', 'تيوتروبيوم', 'bronchodilators', [['18 mcg', 'inhaler']]),
  ...drug('Theophylline', 'تيوفيلين', 'bronchodilators', [
    ['200 mg MR', 'tablet'],
    ['300 mg MR', 'tablet'],
  ]),
  ...drug('Budesonide', 'بوديزونيد', 'inhaled-steroids', [
    ['200 mcg/dose', 'inhaler'],
    ['0.25 mg/mL', 'nebuliser'],
    ['64 mcg/dose', 'nasal_spray'],
  ]),
  ...drug('Budesonide + Formoterol', 'بوديزونيد + فورموتيرول', 'inhaled-steroids', [
    ['160 mcg/4.5 mcg/dose', 'inhaler'],
  ]),
  ...drug('Beclometasone', 'بيكلوميتازون', 'inhaled-steroids', [
    ['250 mcg/dose', 'inhaler'],
    ['50 mcg/dose', 'nasal_spray'],
  ]),
  ...drug('Fluticasone', 'فلوتيكازون', 'inhaled-steroids', [
    ['125 mcg/dose', 'inhaler'],
    ['50 mcg/dose', 'nasal_spray'],
  ]),
  ...drug('Fluticasone + Salmeterol', 'فلوتيكازون + سالميتيرول', 'inhaled-steroids', [
    ['250 mcg/50 mcg/dose', 'inhaler'],
  ]),
  ...drug('Mometasone', 'موميتازون', 'inhaled-steroids', [['50 mcg/dose', 'nasal_spray']]),
  ...drug('Montelukast', 'مونتيلوكاست', 'leukotriene-antagonists', [
    ['4 mg', 'chewable'],
    ['5 mg', 'chewable'],
    ['10 mg', 'tablet'],
  ]),
  ...drug('Ambroxol', 'أمبروكسول', 'mucolytics', [
    ['30 mg', 'tablet'],
    ['15 mg/5 mL', 'syrup'],
    ['30 mg/5 mL', 'syrup'],
  ]),
  ...drug('Bromhexine', 'برومهكسين', 'mucolytics', [
    ['8 mg', 'tablet'],
    ['4 mg/5 mL', 'syrup'],
  ]),
  ...drug('Acetylcysteine', 'أسيتيل سيستئين', 'mucolytics', [
    ['200 mg', 'sachet'],
    ['600 mg', 'effervescent'],
  ]),
  ...drug('Carbocisteine', 'كاربوسيستئين', 'mucolytics', [
    ['375 mg', 'capsule'],
    ['250 mg/5 mL', 'syrup'],
  ]),
  ...drug('Guaifenesin', 'غوايفينيزين', 'mucolytics', [['100 mg/5 mL', 'syrup']]),
  ...drug('Dextromethorphan', 'ديكستروميتورفان', 'cough-suppressants', [['15 mg/5 mL', 'syrup']]),
  ...drug('Butamirate', 'بوتاميرات', 'cough-suppressants', [['7.5 mg/5 mL', 'syrup']]),
  ...drug('Xylometazoline', 'كسيلوميتازولين', 'decongestants', [
    ['0.05%', 'nasal_drops'],
    ['0.1%', 'nasal_spray'],
  ]),
  ...drug('Oxymetazoline', 'أوكسيميتازولين', 'decongestants', [['0.05%', 'nasal_spray']]),
  ...drug('Sodium chloride', 'كلور الصوديوم (محلول ملحي)', 'rehydration', [
    ['0.9%', 'nasal_drops'],
    ['0.9%', 'nasal_spray'],
    ['0.9%', 'nebuliser'],
    ['0.9%', 'injection'],
  ]),
];

export const PAIN_BREATHING_2026_1: readonly DrugItem[] = [
  ...PAIN,
  ...JOINTS_BONES,
  ...ALLERGY,
  ...BREATHING,
];
