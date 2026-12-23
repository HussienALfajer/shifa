// The drug list 2026.1: stomach and bowel, nerves and mind, urinary tract, skin, eye, ear and mouth
// (spec A-08 criterion 1; slice A-08-02).
import { type DrugItem, drug } from './define.ts';

const SPECIAL = { special: true } as const;

const GUT = [
  ...drug('Omeprazole', 'أوميبرازول', 'proton-pump-inhibitors', [
    ['20 mg', 'capsule'],
    ['40 mg', 'capsule'],
    ['40 mg', 'injection'],
  ]),
  ...drug('Esomeprazole', 'إيزوميبرازول', 'proton-pump-inhibitors', [
    ['20 mg', 'tablet'],
    ['40 mg', 'tablet'],
  ]),
  ...drug('Pantoprazole', 'بانتوبرازول', 'proton-pump-inhibitors', [
    ['20 mg', 'tablet'],
    ['40 mg', 'tablet'],
  ]),
  ...drug('Lansoprazole', 'لانسوبرازول', 'proton-pump-inhibitors', [['30 mg', 'capsule']]),
  ...drug('Rabeprazole', 'رابيبرازول', 'proton-pump-inhibitors', [['20 mg', 'tablet']]),
  ...drug('Famotidine', 'فاموتيدين', 'acid-reducers', [
    ['20 mg', 'tablet'],
    ['40 mg', 'tablet'],
  ]),
  ...drug(
    'Aluminium hydroxide + Magnesium hydroxide',
    'هيدروكسيد الألمنيوم + هيدروكسيد المغنيزيوم',
    'acid-reducers',
    [
      ['400 mg/400 mg', 'chewable'],
      ['200 mg/200 mg/5 mL', 'suspension'],
    ],
  ),
  ...drug(
    'Sodium alginate + Sodium bicarbonate',
    'ألجينات الصوديوم + بيكربونات الصوديوم',
    'acid-reducers',
    [['500 mg/267 mg/10 mL', 'suspension']],
  ),
  ...drug('Sucralfate', 'سوكرالفات', 'acid-reducers', [['1 g', 'tablet']]),
  ...drug('Misoprostol', 'ميزوبروستول', 'acid-reducers', [['200 mcg', 'tablet']]),
  ...drug('Metoclopramide', 'ميتوكلوبراميد', 'antiemetics', [
    ['10 mg', 'tablet'],
    ['10 mg/2 mL', 'injection'],
  ]),
  ...drug('Domperidone', 'دومبيريدون', 'antiemetics', [
    ['10 mg', 'tablet'],
    ['1 mg/mL', 'suspension'],
  ]),
  ...drug('Ondansetron', 'أوندانسيترون', 'antiemetics', [
    ['4 mg', 'tablet'],
    ['8 mg', 'tablet'],
    ['4 mg/2 mL', 'injection'],
  ]),
  ...drug('Dimenhydrinate', 'ديمينهيدرينات', 'antiemetics', [['50 mg', 'tablet']]),
  ...drug(
    'Hyoscine butylbromide',
    'هيوسين بوتيل بروميد',
    'antispasmodics',
    [
      ['10 mg', 'tablet'],
      ['20 mg/mL', 'injection'],
    ],
    { trade: ['Buscopan', 'بوسكوبان'] },
  ),
  ...drug('Mebeverine', 'ميبيفيرين', 'antispasmodics', [
    ['135 mg', 'tablet'],
    ['200 mg MR', 'capsule'],
  ]),
  ...drug('Drotaverine', 'دروتافيرين', 'antispasmodics', [['40 mg', 'tablet']]),
  ...drug('Simeticone', 'سيميتيكون', 'antispasmodics', [
    ['40 mg', 'chewable'],
    ['40 mg/mL', 'oral_drops'],
  ]),
  ...drug('Lactulose', 'لاكتولوز', 'laxatives', [['3.35 g/5 mL', 'syrup']]),
  ...drug('Bisacodyl', 'بيساكوديل', 'laxatives', [
    ['5 mg', 'tablet'],
    ['10 mg', 'suppository'],
  ]),
  ...drug('Macrogol', 'ماكروغول', 'laxatives', [['10 g', 'sachet']]),
  ...drug('Glycerol', 'غليسيرول', 'laxatives', [['2 g', 'suppository']]),
  ...drug('Loperamide', 'لوبيراميد', 'antidiarrhoeals', [['2 mg', 'capsule']]),
  ...drug('Nifuroxazide', 'نيفوروكسازيد', 'antidiarrhoeals', [
    ['200 mg', 'capsule'],
    ['220 mg/5 mL', 'suspension'],
  ]),
  ...drug('Oral rehydration salts', 'أملاح الإماهة الفموية', 'rehydration', [['1 L', 'sachet']]),
  ...drug('Mesalazine', 'ميسالازين', 'bowel-anti-inflammatories', [
    ['500 mg', 'tablet'],
    ['500 mg', 'suppository'],
  ]),
  ...drug('Ursodeoxycholic acid', 'حمض أورسودي أوكسي كوليك', 'liver-bile', [['250 mg', 'capsule']]),
  ...drug('Diosmin + Hesperidin', 'ديوسمين + هيسبيريدين', 'haemorrhoids', [
    ['450 mg/50 mg', 'tablet'],
  ]),
];

const NERVES_MIND = [
  ...drug('Carbamazepine', 'كاربامازيبين', 'aromatic-antiepileptics', [
    ['200 mg', 'tablet'],
    ['400 mg', 'tablet'],
    ['100 mg/5 mL', 'suspension'],
  ]),
  ...drug('Phenytoin', 'فينيتوئين', 'aromatic-antiepileptics', [['100 mg', 'capsule']]),
  ...drug('Lamotrigine', 'لاموتريجين', 'aromatic-antiepileptics', [
    ['25 mg', 'tablet'],
    ['100 mg', 'tablet'],
  ]),
  ...drug('Oxcarbazepine', 'أوكسكاربازيبين', 'aromatic-antiepileptics', [['300 mg', 'tablet']]),
  ...drug(
    'Phenobarbital',
    'فينوباربيتال',
    'aromatic-antiepileptics',
    [
      ['30 mg', 'tablet'],
      ['100 mg', 'tablet'],
    ],
    SPECIAL,
  ),
  ...drug('Valproate', 'فالبروات', 'antiepileptics', [
    ['200 mg', 'tablet'],
    ['500 mg', 'tablet'],
    ['200 mg/5 mL', 'syrup'],
  ]),
  ...drug('Levetiracetam', 'ليفيتيراسيتام', 'antiepileptics', [
    ['500 mg', 'tablet'],
    ['100 mg/mL', 'syrup'],
  ]),
  ...drug('Topiramate', 'توبيرامات', 'antiepileptics', [
    ['25 mg', 'tablet'],
    ['50 mg', 'tablet'],
  ]),
  ...drug('Gabapentin', 'غابابنتين', 'antiepileptics', [
    ['300 mg', 'capsule'],
    ['400 mg', 'capsule'],
  ]),
  ...drug(
    'Pregabalin',
    'بريغابالين',
    'antiepileptics',
    [
      ['75 mg', 'capsule'],
      ['150 mg', 'capsule'],
    ],
    SPECIAL,
  ),
  ...drug('Clonazepam', 'كلونازيبام', 'sedatives', [['2 mg', 'tablet']], SPECIAL),
  ...drug(
    'Diazepam',
    'ديازيبام',
    'sedatives',
    [
      ['5 mg', 'tablet'],
      ['10 mg/2 mL', 'injection'],
    ],
    SPECIAL,
  ),
  ...drug('Alprazolam', 'ألبرازولام', 'sedatives', [['0.5 mg', 'tablet']], SPECIAL),
  ...drug('Bromazepam', 'برومازيبام', 'sedatives', [['3 mg', 'tablet']], SPECIAL),
  ...drug('Lorazepam', 'لورازيبام', 'sedatives', [['1 mg', 'tablet']], SPECIAL),
  ...drug('Zolpidem', 'زولبيديم', 'sedatives', [['10 mg', 'tablet']], SPECIAL),
  ...drug('Melatonin', 'ميلاتونين', 'sedatives', [['3 mg', 'tablet']]),
  ...drug('Amitriptyline', 'أميتريبتيلين', 'antidepressants', [
    ['10 mg', 'tablet'],
    ['25 mg', 'tablet'],
  ]),
  ...drug('Fluoxetine', 'فلوكسيتين', 'antidepressants', [['20 mg', 'capsule']]),
  ...drug('Sertraline', 'سيرترالين', 'antidepressants', [
    ['50 mg', 'tablet'],
    ['100 mg', 'tablet'],
  ]),
  ...drug('Escitalopram', 'إيسيتالوبرام', 'antidepressants', [
    ['10 mg', 'tablet'],
    ['20 mg', 'tablet'],
  ]),
  ...drug('Paroxetine', 'باروكسيتين', 'antidepressants', [['20 mg', 'tablet']]),
  ...drug('Venlafaxine', 'فينلافاكسين', 'antidepressants', [['75 mg MR', 'capsule']]),
  ...drug('Duloxetine', 'دولوكسيتين', 'antidepressants', [
    ['30 mg', 'capsule'],
    ['60 mg', 'capsule'],
  ]),
  ...drug('Mirtazapine', 'ميرتازابين', 'antidepressants', [['30 mg', 'tablet']]),
  ...drug('Risperidone', 'ريسبيريدون', 'antipsychotics', [
    ['1 mg', 'tablet'],
    ['2 mg', 'tablet'],
  ]),
  ...drug('Olanzapine', 'أولانزابين', 'antipsychotics', [
    ['5 mg', 'tablet'],
    ['10 mg', 'tablet'],
  ]),
  ...drug('Quetiapine', 'كويتيابين', 'antipsychotics', [
    ['25 mg', 'tablet'],
    ['100 mg', 'tablet'],
  ]),
  ...drug('Haloperidol', 'هالوبيريدول', 'antipsychotics', [['5 mg', 'tablet']]),
  ...drug('Sulpiride', 'سولبيريد', 'antipsychotics', [['50 mg', 'capsule']]),
  ...drug('Levodopa + Carbidopa', 'ليفودوبا + كاربيدوبا', 'parkinson-dementia', [
    ['250 mg/25 mg', 'tablet'],
  ]),
  ...drug('Donepezil', 'دونيبيزيل', 'parkinson-dementia', [['10 mg', 'tablet']]),
  ...drug('Memantine', 'ميمانتين', 'parkinson-dementia', [['10 mg', 'tablet']]),
  ...drug('Betahistine', 'بيتاهيستين', 'antiemetics', [
    ['16 mg', 'tablet'],
    ['24 mg', 'tablet'],
  ]),
];

const URINARY = [
  ...drug('Tamsulosin', 'تامسولوسين', 'urologicals', [['0.4 mg MR', 'capsule']]),
  ...drug('Finasteride', 'فيناستيريد', 'urologicals', [['5 mg', 'tablet']]),
  ...drug('Solifenacin', 'سوليفيناسين', 'urologicals', [['5 mg', 'tablet']]),
  ...drug('Oxybutynin', 'أوكسيبوتينين', 'urologicals', [['5 mg', 'tablet']]),
  ...drug('Sildenafil', 'سيلدينافيل', 'urologicals', [
    ['50 mg', 'tablet'],
    ['100 mg', 'tablet'],
  ]),
  ...drug('Tadalafil', 'تادالافيل', 'urologicals', [['20 mg', 'tablet']]),
  ...drug('Desmopressin', 'ديسموبريسين', 'urologicals', [['0.2 mg', 'tablet']]),
];

const SKIN = [
  ...drug('Hydrocortisone', 'هيدروكورتيزون', 'topical-steroids', [
    ['1%', 'cream'],
    ['1%', 'ointment'],
  ]),
  ...drug('Betamethasone', 'بيتاميتازون', 'topical-steroids', [
    ['0.05%', 'cream'],
    ['0.05%', 'ointment'],
    ['0.1%', 'lotion'],
  ]),
  ...drug('Mometasone', 'موميتازون', 'topical-steroids', [['0.1%', 'cream']]),
  ...drug('Clobetasol', 'كلوبيتازول', 'topical-steroids', [
    ['0.05%', 'cream'],
    ['0.05%', 'ointment'],
  ]),
  ...drug('Fusidic acid + Hydrocortisone', 'حمض الفوسيديك + هيدروكورتيزون', 'topical-steroids', [
    ['2%/1%', 'cream'],
  ]),
  ...drug('Tacrolimus', 'تاكروليموس', 'immunosuppressants', [['0.1%', 'ointment']]),
  ...drug('Azathioprine', 'أزاتيوبرين', 'immunosuppressants', [['50 mg', 'tablet']]),
  ...drug('Isotretinoin', 'إيزوتريتينوئين', 'acne', [
    ['10 mg', 'capsule'],
    ['20 mg', 'capsule'],
  ]),
  ...drug('Tretinoin', 'تريتينوئين', 'acne', [['0.05%', 'cream']]),
  ...drug('Adapalene', 'أدابالين', 'acne', [['0.1%', 'gel']]),
  ...drug('Benzoyl peroxide', 'بيروكسيد البنزويل', 'acne', [['5%', 'gel']]),
  ...drug('Clindamycin', 'كليندامايسين', 'lincosamides', [['1%', 'gel']]),
  ...drug('Salicylic acid', 'حمض الساليسيليك', 'salicylates', [['5%', 'ointment']]),
  ...drug('Urea', 'يوريا', 'emollients', [['10%', 'cream']]),
  ...drug('Zinc oxide', 'أكسيد الزنك', 'emollients', [['20%', 'ointment']]),
  ...drug('Dexpanthenol', 'ديكسبانتينول', 'emollients', [['5%', 'cream']]),
  ...drug('Calamine', 'كالامين', 'emollients', [['8%', 'lotion']]),
  ...drug('Minoxidil', 'مينوكسيديل', 'emollients', [['5%', 'solution']]),
  ...drug('Silver sulfadiazine', 'سلفاديازين الفضة', 'sulfonamides', [['1%', 'cream']]),
  ...drug('Povidone-iodine', 'بوفيدون اليود', 'iodine', [
    ['10%', 'solution'],
    ['1%', 'mouthwash'],
  ]),
  ...drug('Chlorhexidine', 'كلورهيكسيدين', 'antiseptics', [['0.12%', 'mouthwash']]),
];

const EYE_EAR_MOUTH = [
  ...drug('Artificial tears (Hypromellose)', 'دموع صناعية (هيبروميلوز)', 'eye-allergy-dryness', [
    ['0.3%', 'eye_drops'],
  ]),
  ...drug('Olopatadine', 'أولوباتادين', 'eye-allergy-dryness', [['0.1%', 'eye_drops']]),
  ...drug('Ketotifen', 'كيتوتيفين', 'eye-allergy-dryness', [['0.025%', 'eye_drops']]),
  ...drug('Dexamethasone + Tobramycin', 'ديكساميتازون + توبرامايسين', 'aminoglycosides', [
    ['0.1%/0.3%', 'eye_drops'],
  ]),
  ...drug('Timolol', 'تيمولول', 'glaucoma', [['0.5%', 'eye_drops']]),
  ...drug('Latanoprost', 'لاتانوبروست', 'glaucoma', [['0.005%', 'eye_drops']]),
  ...drug('Lidocaine', 'ليدوكائين', 'local-anaesthetics', [
    ['2%', 'injection'],
    ['2%', 'gel'],
    ['10%', 'solution'],
  ]),
  ...drug('Lidocaine + Epinephrine', 'ليدوكائين + إبينيفرين', 'local-anaesthetics', [
    ['2%/1:100000', 'injection'],
  ]),
  ...drug('Benzydamine', 'بنزيدامين', 'nsaids', [['0.15%', 'mouthwash']]),
];

export const GUT_NERVES_SKIN_2026_1: readonly DrugItem[] = [
  ...GUT,
  ...NERVES_MIND,
  ...URINARY,
  ...SKIN,
  ...EYE_EAR_MOUTH,
];
