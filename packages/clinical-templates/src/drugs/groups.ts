// Shifa's own drug groups (spec A-08 criteria 1, 14; slice A-08-02): what a drug is compared with a
// patient's allergies by. `agents` are the allergens (allergens.ts) that mean this group itself;
// `related` the ones that may share with it, shown as «قد يتشارك»: another group, or one medicine
// of this group (that medicine itself is found by its name). The table belongs to a list
// version, so the named reviewer of the list reviews it too. A `key` keeps its meaning.

export interface DrugGroup {
  readonly key: string;
  readonly nameAr: string;
  readonly nameEn: string;
  readonly agents: readonly string[];
  readonly related: readonly string[];
}

const group = (
  key: string,
  nameAr: string,
  nameEn: string,
  agents: readonly string[] = [],
  related: readonly string[] = [],
): DrugGroup => ({ key, nameAr, nameEn, agents, related });

export const DRUG_GROUPS_2026_1: readonly DrugGroup[] = [
  // Pain, fever, joints
  group('paracetamol', 'الباراسيتامول ومركباته', 'Paracetamol', ['paracetamol']),
  group('salicylates', 'الساليسيلات', 'Salicylates', ['aspirin'], ['ibuprofen', 'diclofenac']),
  group(
    'nsaids',
    'مضادات الالتهاب غير الستيروئيدية',
    'Non-steroidal anti-inflammatories',
    [],
    ['aspirin', 'ibuprofen', 'diclofenac', 'metamizole'],
  ),
  group('opioids', 'المسكنات الأفيونية', 'Opioids', [], ['codeine', 'morphine']),
  group('muscle-relaxants', 'مرخيات العضلات', 'Muscle relaxants'),
  group('gout', 'أدوية النقرس', 'Gout medicines'),
  group('bone', 'أدوية هشاشة العظام', 'Osteoporosis medicines'),
  group('migraine', 'أدوية الشقيقة', 'Migraine medicines'),
  group('antirheumatics', 'أدوية الرثية المعدلة للمرض', 'Disease-modifying antirheumatics'),
  // Infection
  group(
    'penicillins',
    'البنسلينات',
    'Penicillins',
    ['penicillin', 'amoxicillin'],
    ['cephalosporins'],
  ),
  group(
    'cephalosporins',
    'السيفالوسبورينات',
    'Cephalosporins',
    ['cephalosporins'],
    ['penicillin', 'amoxicillin'],
  ),
  group('macrolides', 'الماكروليدات', 'Macrolides', ['macrolides']),
  group('lincosamides', 'اللينكوزاميدات', 'Lincosamides'),
  group('tetracyclines', 'التتراسيكلينات', 'Tetracyclines', ['tetracyclines']),
  group('quinolones', 'الكينولونات', 'Quinolones', ['quinolones']),
  group('sulfonamides', 'السلفوناميدات', 'Sulfonamides', ['sulfonamides']),
  // Both a sulfonamide and a salicylate.
  group('sulfasalazine', 'السلفاسالازين', 'Sulfasalazine', ['sulfonamides'], ['aspirin']),
  group('aminoglycosides', 'الأمينوغليكوزيدات', 'Aminoglycosides'),
  group('nitroimidazoles', 'النتروإيميدازولات', 'Nitroimidazoles'),
  group('other-antibacterials', 'مضادات جرثومية أخرى', 'Other antibacterials'),
  group('antituberculars', 'أدوية السل', 'Tuberculosis medicines'),
  group('antifungals', 'مضادات الفطريات', 'Antifungals'),
  group('antivirals', 'مضادات الفيروسات', 'Antivirals'),
  group('antiparasitics', 'مضادات الطفيليات', 'Antiparasitics'),
  // Breathing, allergy
  group('antihistamines', 'مضادات الهيستامين', 'Antihistamines'),
  group('bronchodilators', 'موسعات القصبات', 'Bronchodilators'),
  group('inhaled-steroids', 'الستيروئيدات الإنشاقية والأنفية', 'Inhaled and nasal steroids'),
  group('leukotriene-antagonists', 'مضادات اللوكوترين', 'Leukotriene antagonists'),
  group('mucolytics', 'المقشعات وحالات البلغم', 'Expectorants and mucolytics'),
  group('cough-suppressants', 'مهدئات السعال', 'Cough suppressants'),
  group('decongestants', 'مضادات الاحتقان', 'Decongestants'),
  // Stomach, bowel
  group('proton-pump-inhibitors', 'مثبطات مضخة البروتون', 'Proton-pump inhibitors'),
  group('acid-reducers', 'مضادات الحموضة وحاصرات H2', 'Antacids and H2 blockers'),
  group('antiemetics', 'مضادات الإقياء ومحركات المعدة', 'Antiemetics and prokinetics'),
  group('antispasmodics', 'مضادات التشنج', 'Antispasmodics'),
  group('laxatives', 'الملينات', 'Laxatives'),
  group('antidiarrhoeals', 'مضادات الإسهال', 'Antidiarrhoeals'),
  group('rehydration', 'الإماهة وتعويض الشوارد', 'Rehydration and electrolytes'),
  group(
    'bowel-anti-inflammatories',
    'أدوية التهاب الأمعاء',
    'Bowel anti-inflammatories',
    [],
    ['aspirin'],
  ),
  group('liver-bile', 'أدوية الكبد والصفراء', 'Liver and bile medicines'),
  group('haemorrhoids', 'أدوية البواسير والأوردة', 'Haemorrhoid and vein medicines'),
  // Heart, vessels, blood
  group('beta-blockers', 'حاصرات بيتا', 'Beta blockers'),
  group('calcium-channel-blockers', 'حاصرات الكالسيوم', 'Calcium-channel blockers'),
  group('ace-inhibitors', 'مثبطات الخميرة المحولة', 'ACE inhibitors'),
  group('angiotensin-blockers', 'حاصرات الأنجيوتنسين', 'Angiotensin receptor blockers'),
  group('diuretics', 'المدرات', 'Diuretics'),
  group('other-antihypertensives', 'خافضات ضغط أخرى', 'Other antihypertensives'),
  group('nitrates-antianginals', 'النترات ومضادات الخناق', 'Nitrates and antianginals'),
  group('antiarrhythmics', 'منظمات نظم القلب', 'Antiarrhythmics and digoxin'),
  group('statins-lipids', 'خافضات الدسم', 'Lipid-lowering medicines'),
  group('antiplatelets', 'مضادات تكدس الصفيحات', 'Antiplatelets'),
  group('anticoagulants', 'مضادات التخثر', 'Anticoagulants'),
  group('haemostatics', 'مرقئات النزف', 'Haemostatics'),
  // Hormones, vitamins
  group('insulins', 'الإنسولينات', 'Insulins', ['insulin']),
  group('oral-antidiabetics', 'خافضات السكر', 'Glucose-lowering medicines'),
  group('thyroid', 'أدوية الدرق', 'Thyroid medicines'),
  group('systemic-steroids', 'الستيروئيدات الجهازية', 'Systemic steroids'),
  group('sex-hormones', 'الهرمونات النسائية ومانعات الحمل', 'Female hormones and contraceptives'),
  group('vitamins', 'الفيتامينات', 'Vitamins'),
  group('minerals', 'المعادن وأدوية فقر الدم', 'Minerals and anaemia medicines'),
  // Nerves, mind
  group(
    'aromatic-antiepileptics',
    'مضادات الصرع العطرية',
    'Aromatic antiepileptics',
    [],
    ['carbamazepine', 'phenytoin'],
  ),
  group('antiepileptics', 'مضادات صرع أخرى', 'Other antiepileptics'),
  group('antidepressants', 'مضادات الاكتئاب', 'Antidepressants'),
  group('antipsychotics', 'مضادات الذهان', 'Antipsychotics'),
  group('sedatives', 'المهدئات والمنومات', 'Sedatives and hypnotics'),
  group('parkinson-dementia', 'أدوية باركنسون والخرف', 'Parkinson and dementia medicines'),
  // Kidney, urinary tract
  group('urologicals', 'أدوية المسالك البولية', 'Urinary tract medicines'),
  // Skin, eye, ear, mouth
  group('topical-steroids', 'الستيروئيدات الموضعية', 'Topical steroids'),
  group('acne', 'أدوية حب الشباب', 'Acne medicines'),
  group('emollients', 'المرطبات والواقيات الجلدية', 'Emollients and skin protectives'),
  group('antiseptics', 'المطهرات', 'Antiseptics'),
  group('iodine', 'مركبات اليود', 'Iodine compounds', ['povidone-iodine']),
  group('scabies-lice', 'أدوية الجرب والقمل', 'Scabies and lice medicines'),
  group('eye-allergy-dryness', 'أدوية تحسس العين وجفافها', 'Eye allergy and dryness medicines'),
  group('glaucoma', 'أدوية الزرق', 'Glaucoma medicines'),
  group('local-anaesthetics', 'المخدرات الموضعية', 'Local anaesthetics', [], ['lidocaine']),
  group('immunosuppressants', 'مثبطات المناعة', 'Immunosuppressants'),
];
