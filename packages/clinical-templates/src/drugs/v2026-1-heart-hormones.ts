// The drug list 2026.1: heart, vessels, blood, hormones, vitamins (spec A-08 criterion 1; slice
// A-08-02).
import { type DrugItem, drug } from './define.ts';

const HEART = [
  ...drug('Bisoprolol', 'بيسوبرولول', 'beta-blockers', [
    ['2.5 mg', 'tablet'],
    ['5 mg', 'tablet'],
    ['10 mg', 'tablet'],
  ]),
  ...drug('Atenolol', 'أتينولول', 'beta-blockers', [
    ['50 mg', 'tablet'],
    ['100 mg', 'tablet'],
  ]),
  ...drug('Metoprolol', 'ميتوبرولول', 'beta-blockers', [
    ['50 mg', 'tablet'],
    ['100 mg', 'tablet'],
  ]),
  ...drug('Carvedilol', 'كارفيديلول', 'beta-blockers', [
    ['6.25 mg', 'tablet'],
    ['12.5 mg', 'tablet'],
    ['25 mg', 'tablet'],
  ]),
  ...drug('Propranolol', 'بروبرانولول', 'beta-blockers', [
    ['10 mg', 'tablet'],
    ['40 mg', 'tablet'],
  ]),
  ...drug('Nebivolol', 'نيبيفولول', 'beta-blockers', [['5 mg', 'tablet']]),
  ...drug('Amlodipine', 'أملوديبين', 'calcium-channel-blockers', [
    ['5 mg', 'tablet'],
    ['10 mg', 'tablet'],
  ]),
  ...drug('Nifedipine', 'نيفيديبين', 'calcium-channel-blockers', [
    ['20 mg MR', 'tablet'],
    ['30 mg MR', 'tablet'],
  ]),
  ...drug('Diltiazem', 'ديلتيازيم', 'calcium-channel-blockers', [
    ['60 mg', 'tablet'],
    ['90 mg MR', 'capsule'],
  ]),
  ...drug('Verapamil', 'فيراباميل', 'calcium-channel-blockers', [
    ['80 mg', 'tablet'],
    ['240 mg MR', 'tablet'],
  ]),
  ...drug('Captopril', 'كابتوبريل', 'ace-inhibitors', [
    ['25 mg', 'tablet'],
    ['50 mg', 'tablet'],
  ]),
  ...drug('Enalapril', 'إينالابريل', 'ace-inhibitors', [
    ['5 mg', 'tablet'],
    ['10 mg', 'tablet'],
    ['20 mg', 'tablet'],
  ]),
  ...drug('Lisinopril', 'ليزينوبريل', 'ace-inhibitors', [
    ['5 mg', 'tablet'],
    ['10 mg', 'tablet'],
    ['20 mg', 'tablet'],
  ]),
  ...drug('Ramipril', 'راميبريل', 'ace-inhibitors', [
    ['2.5 mg', 'tablet'],
    ['5 mg', 'tablet'],
    ['10 mg', 'tablet'],
  ]),
  ...drug('Perindopril', 'بيريندوبريل', 'ace-inhibitors', [['5 mg', 'tablet']]),
  ...drug('Losartan', 'لوسارتان', 'angiotensin-blockers', [
    ['50 mg', 'tablet'],
    ['100 mg', 'tablet'],
  ]),
  ...drug('Losartan + Hydrochlorothiazide', 'لوسارتان + هيدروكلوروتيازيد', 'angiotensin-blockers', [
    ['50 mg/12.5 mg', 'tablet'],
  ]),
  ...drug('Valsartan', 'فالسارتان', 'angiotensin-blockers', [
    ['80 mg', 'tablet'],
    ['160 mg', 'tablet'],
  ]),
  ...drug(
    'Valsartan + Hydrochlorothiazide',
    'فالسارتان + هيدروكلوروتيازيد',
    'angiotensin-blockers',
    [['160 mg/12.5 mg', 'tablet']],
  ),
  ...drug('Candesartan', 'كانديسارتان', 'angiotensin-blockers', [
    ['8 mg', 'tablet'],
    ['16 mg', 'tablet'],
  ]),
  ...drug('Telmisartan', 'تيلميسارتان', 'angiotensin-blockers', [
    ['40 mg', 'tablet'],
    ['80 mg', 'tablet'],
  ]),
  ...drug('Hydrochlorothiazide', 'هيدروكلوروتيازيد', 'diuretics', [['25 mg', 'tablet']]),
  ...drug('Indapamide', 'إنداباميد', 'diuretics', [['1.5 mg MR', 'tablet']]),
  ...drug('Furosemide', 'فوروسيميد', 'diuretics', [
    ['40 mg', 'tablet'],
    ['20 mg/2 mL', 'injection'],
  ]),
  ...drug('Spironolactone', 'سبيرونولاكتون', 'diuretics', [
    ['25 mg', 'tablet'],
    ['100 mg', 'tablet'],
  ]),
  ...drug('Methyldopa', 'ميتيل دوبا', 'other-antihypertensives', [['250 mg', 'tablet']]),
  ...drug('Doxazosin', 'دوكسازوسين', 'other-antihypertensives', [
    ['2 mg', 'tablet'],
    ['4 mg', 'tablet'],
  ]),
  ...drug('Isosorbide dinitrate', 'إيزوسوربيد دي نترات', 'nitrates-antianginals', [
    ['5 mg', 'sublingual'],
    ['10 mg', 'tablet'],
  ]),
  ...drug('Isosorbide mononitrate', 'إيزوسوربيد مونو نترات', 'nitrates-antianginals', [
    ['20 mg', 'tablet'],
    ['40 mg', 'tablet'],
  ]),
  ...drug('Nitroglycerin', 'نتروغليسيرين', 'nitrates-antianginals', [['0.5 mg', 'sublingual']]),
  ...drug('Trimetazidine', 'تريميتازيدين', 'nitrates-antianginals', [['35 mg MR', 'tablet']]),
  ...drug('Digoxin', 'ديجوكسين', 'antiarrhythmics', [['0.25 mg', 'tablet']]),
  ...drug('Amiodarone', 'أميودارون', 'antiarrhythmics', [['200 mg', 'tablet']]),
  ...drug('Atorvastatin', 'أتورفاستاتين', 'statins-lipids', [
    ['10 mg', 'tablet'],
    ['20 mg', 'tablet'],
    ['40 mg', 'tablet'],
    ['80 mg', 'tablet'],
  ]),
  ...drug('Rosuvastatin', 'روزوفاستاتين', 'statins-lipids', [
    ['5 mg', 'tablet'],
    ['10 mg', 'tablet'],
    ['20 mg', 'tablet'],
  ]),
  ...drug('Simvastatin', 'سيمفاستاتين', 'statins-lipids', [['20 mg', 'tablet']]),
  ...drug('Ezetimibe', 'إيزيتيميب', 'statins-lipids', [['10 mg', 'tablet']]),
  ...drug('Fenofibrate', 'فينوفيبرات', 'statins-lipids', [
    ['145 mg', 'tablet'],
    ['200 mg', 'capsule'],
  ]),
];

const BLOOD = [
  ...drug('Clopidogrel', 'كلوبيدوغريل', 'antiplatelets', [['75 mg', 'tablet']]),
  ...drug('Ticagrelor', 'تيكاغريلور', 'antiplatelets', [['90 mg', 'tablet']]),
  ...drug('Warfarin', 'وارفارين', 'anticoagulants', [
    ['1 mg', 'tablet'],
    ['5 mg', 'tablet'],
  ]),
  ...drug('Rivaroxaban', 'ريفاروكسابان', 'anticoagulants', [
    ['10 mg', 'tablet'],
    ['15 mg', 'tablet'],
    ['20 mg', 'tablet'],
  ]),
  ...drug('Apixaban', 'أبيكسابان', 'anticoagulants', [
    ['2.5 mg', 'tablet'],
    ['5 mg', 'tablet'],
  ]),
  ...drug('Enoxaparin', 'إينوكسابارين', 'anticoagulants', [
    ['40 mg/0.4 mL', 'injection'],
    ['60 mg/0.6 mL', 'injection'],
  ]),
  ...drug('Tranexamic acid', 'حمض الترانيكساميك', 'haemostatics', [
    ['500 mg', 'tablet'],
    ['500 mg/5 mL', 'injection'],
  ]),
];

const HORMONES = [
  ...drug('Insulin glargine', 'إنسولين غلارجين', 'insulins', [['100 IU/mL', 'injection']]),
  ...drug('Insulin aspart', 'إنسولين أسبارت', 'insulins', [['100 IU/mL', 'injection']]),
  ...drug('Insulin human, regular', 'إنسولين بشري سريع', 'insulins', [['100 IU/mL', 'injection']]),
  ...drug('Insulin human, isophane', 'إنسولين بشري متوسط (NPH)', 'insulins', [
    ['100 IU/mL', 'injection'],
  ]),
  ...drug('Insulin human, mixed 30/70', 'إنسولين بشري مختلط 30/70', 'insulins', [
    ['100 IU/mL', 'injection'],
  ]),
  ...drug(
    'Metformin',
    'ميتفورمين',
    'oral-antidiabetics',
    [
      ['500 mg', 'tablet'],
      ['850 mg', 'tablet'],
      ['1000 mg', 'tablet'],
    ],
    { trade: ['Glucophage', 'غلوكوفاج'] },
  ),
  ...drug('Gliclazide', 'غليكلازيد', 'oral-antidiabetics', [
    ['30 mg MR', 'tablet'],
    ['60 mg MR', 'tablet'],
    ['80 mg', 'tablet'],
  ]),
  ...drug('Glimepiride', 'غليميبيريد', 'oral-antidiabetics', [
    ['1 mg', 'tablet'],
    ['2 mg', 'tablet'],
    ['4 mg', 'tablet'],
  ]),
  ...drug('Glibenclamide', 'غليبنكلاميد', 'oral-antidiabetics', [['5 mg', 'tablet']]),
  ...drug('Sitagliptin', 'سيتاغليبتين', 'oral-antidiabetics', [
    ['50 mg', 'tablet'],
    ['100 mg', 'tablet'],
  ]),
  ...drug('Vildagliptin', 'فيلداغليبتين', 'oral-antidiabetics', [['50 mg', 'tablet']]),
  ...drug('Pioglitazone', 'بيوغليتازون', 'oral-antidiabetics', [['30 mg', 'tablet']]),
  ...drug('Empagliflozin', 'إمباغليفلوزين', 'oral-antidiabetics', [
    ['10 mg', 'tablet'],
    ['25 mg', 'tablet'],
  ]),
  ...drug('Dapagliflozin', 'داباغليفلوزين', 'oral-antidiabetics', [['10 mg', 'tablet']]),
  ...drug('Levothyroxine', 'ليفوتيروكسين', 'thyroid', [
    ['25 mcg', 'tablet'],
    ['50 mcg', 'tablet'],
    ['100 mcg', 'tablet'],
  ]),
  ...drug('Methimazole', 'ميتيمازول', 'thyroid', [['5 mg', 'tablet']]),
  ...drug('Propylthiouracil', 'بروبيل تيوأوراسيل', 'thyroid', [['50 mg', 'tablet']]),
  ...drug('Prednisolone', 'بريدنيزولون', 'systemic-steroids', [
    ['5 mg', 'tablet'],
    ['20 mg', 'tablet'],
    ['15 mg/5 mL', 'syrup'],
  ]),
  ...drug('Dexamethasone', 'ديكساميتازون', 'systemic-steroids', [
    ['0.5 mg', 'tablet'],
    ['8 mg/2 mL', 'injection'],
  ]),
  ...drug('Methylprednisolone', 'ميتيل بريدنيزولون', 'systemic-steroids', [
    ['4 mg', 'tablet'],
    ['16 mg', 'tablet'],
    ['40 mg', 'injection'],
  ]),
  ...drug('Hydrocortisone', 'هيدروكورتيزون', 'systemic-steroids', [
    ['10 mg', 'tablet'],
    ['100 mg', 'injection'],
  ]),
  ...drug('Betamethasone', 'بيتاميتازون', 'systemic-steroids', [['4 mg/mL', 'injection']]),
  ...drug(
    'Ethinylestradiol + Levonorgestrel',
    'إيتينيل إستراديول + ليفونورجيستريل',
    'sex-hormones',
    [['0.03 mg/0.15 mg', 'tablet']],
  ),
  ...drug('Levonorgestrel', 'ليفونورجيستريل', 'sex-hormones', [['1.5 mg', 'tablet']]),
  ...drug('Progesterone', 'بروجيستيرون', 'sex-hormones', [
    ['200 mg', 'capsule'],
    ['400 mg', 'suppository'],
  ]),
  ...drug('Dydrogesterone', 'ديدروجيستيرون', 'sex-hormones', [['10 mg', 'tablet']]),
  ...drug('Norethisterone', 'نوريتيستيرون', 'sex-hormones', [['5 mg', 'tablet']]),
  ...drug('Medroxyprogesterone', 'ميدروكسي بروجيستيرون', 'sex-hormones', [
    ['5 mg', 'tablet'],
    ['150 mg/mL', 'injection'],
  ]),
  ...drug('Clomifene', 'كلوميفين', 'sex-hormones', [['50 mg', 'tablet']]),
  ...drug('Letrozole', 'ليتروزول', 'sex-hormones', [['2.5 mg', 'tablet']]),
  ...drug('Cabergoline', 'كابيرغولين', 'sex-hormones', [['0.5 mg', 'tablet']]),
];

const VITAMINS_MINERALS = [
  ...drug('Folic acid', 'حمض الفوليك', 'vitamins', [
    ['0.4 mg', 'tablet'],
    ['5 mg', 'tablet'],
  ]),
  ...drug('Cholecalciferol', 'فيتامين د3 (كوليكالسيفيرول)', 'vitamins', [
    ['1000 IU', 'capsule'],
    ['5000 IU', 'capsule'],
    ['50000 IU', 'capsule'],
    ['400 IU/drop', 'oral_drops'],
  ]),
  ...drug('Alfacalcidol', 'ألفاكالسيدول', 'vitamins', [['0.25 mcg', 'capsule']]),
  ...drug('Cyanocobalamin', 'فيتامين ب12 (سيانوكوبالامين)', 'vitamins', [
    ['1000 mcg', 'tablet'],
    ['1 mg/mL', 'injection'],
  ]),
  ...drug('Vitamin B1 + B6 + B12', 'فيتامين ب1 + ب6 + ب12', 'vitamins', [
    ['100 mg/200 mg/200 mcg', 'tablet'],
  ]),
  ...drug('Ascorbic acid', 'فيتامين ج (حمض الأسكوربيك)', 'vitamins', [
    ['500 mg', 'tablet'],
    ['1 g', 'effervescent'],
  ]),
  ...drug('Vitamin A', 'فيتامين أ', 'vitamins', [['50000 IU', 'capsule']]),
  ...drug('Ferrous sulfate', 'سلفات الحديد', 'minerals', [
    ['200 mg', 'tablet'],
    ['125 mg/mL', 'oral_drops'],
  ]),
  ...drug('Ferrous fumarate + Folic acid', 'فومارات الحديد + حمض الفوليك', 'minerals', [
    ['200 mg/0.4 mg', 'capsule'],
  ]),
  ...drug('Iron polymaltose', 'الحديد متعدد المالتوز', 'minerals', [
    ['100 mg', 'chewable'],
    ['50 mg/5 mL', 'syrup'],
  ]),
  ...drug('Calcium carbonate + Vitamin D3', 'كربونات الكالسيوم + فيتامين د3', 'minerals', [
    ['600 mg/400 IU', 'tablet'],
  ]),
  ...drug('Magnesium', 'مغنيزيوم', 'minerals', [['300 mg', 'sachet']]),
  ...drug('Zinc sulfate', 'سلفات الزنك', 'minerals', [
    ['20 mg', 'tablet'],
    ['20 mg/5 mL', 'syrup'],
  ]),
  ...drug('Potassium chloride', 'كلور البوتاسيوم', 'minerals', [['600 mg MR', 'tablet']]),
];

export const HEART_HORMONES_2026_1: readonly DrugItem[] = [
  ...HEART,
  ...BLOOD,
  ...HORMONES,
  ...VITAMINS_MINERALS,
];
