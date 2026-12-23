// The drug list 2026.1: infection (spec A-08 criterion 1; slice A-08-02).
import { type DrugItem, drug } from './define.ts';

const PENICILLINS = [
  ...drug('Amoxicillin', 'أموكسيسيلين', 'penicillins', [
    ['250 mg', 'capsule'],
    ['500 mg', 'capsule'],
    ['1 g', 'tablet'],
    ['125 mg/5 mL', 'suspension'],
    ['250 mg/5 mL', 'suspension'],
  ]),
  ...drug(
    'Amoxicillin + Clavulanic acid',
    'أموكسيسيلين + حمض الكلافولانيك',
    'penicillins',
    [
      ['375 mg', 'tablet'],
      ['625 mg', 'tablet'],
      ['1 g', 'tablet'],
      ['156 mg/5 mL', 'suspension'],
      ['228 mg/5 mL', 'suspension'],
      ['312 mg/5 mL', 'suspension'],
      ['457 mg/5 mL', 'suspension'],
      ['1.2 g', 'injection'],
    ],
    { trade: ['Augmentin', 'أوغمنتين'] },
  ),
  ...drug('Ampicillin', 'أمبيسيلين', 'penicillins', [
    ['500 mg', 'capsule'],
    ['1 g', 'injection'],
  ]),
  ...drug('Flucloxacillin', 'فلوكلوكساسيلين', 'penicillins', [
    ['250 mg', 'capsule'],
    ['500 mg', 'capsule'],
  ]),
  ...drug('Phenoxymethylpenicillin', 'فينوكسي ميثيل بنسلين (بنسلين V)', 'penicillins', [
    ['1000000 IU', 'tablet'],
    ['250 mg/5 mL', 'suspension'],
  ]),
  ...drug('Benzathine benzylpenicillin', 'بنزاتين بنزيل بنسلين', 'penicillins', [
    ['1200000 IU', 'injection'],
  ]),
];

const CEPHALOSPORINS = [
  ...drug('Cefalexin', 'سيفالكسين', 'cephalosporins', [
    ['500 mg', 'capsule'],
    ['250 mg/5 mL', 'suspension'],
  ]),
  ...drug('Cefadroxil', 'سيفادروكسيل', 'cephalosporins', [
    ['500 mg', 'capsule'],
    ['250 mg/5 mL', 'suspension'],
  ]),
  ...drug('Cefaclor', 'سيفاكلور', 'cephalosporins', [
    ['500 mg', 'capsule'],
    ['250 mg/5 mL', 'suspension'],
  ]),
  ...drug('Cefprozil', 'سيفبروزيل', 'cephalosporins', [
    ['500 mg', 'tablet'],
    ['250 mg/5 mL', 'suspension'],
  ]),
  ...drug(
    'Cefuroxime',
    'سيفوروكسيم',
    'cephalosporins',
    [
      ['250 mg', 'tablet'],
      ['500 mg', 'tablet'],
      ['125 mg/5 mL', 'suspension'],
    ],
    { trade: ['Zinnat', 'زينات'] },
  ),
  ...drug('Cefixime', 'سيفيكسيم', 'cephalosporins', [
    ['200 mg', 'capsule'],
    ['400 mg', 'capsule'],
    ['100 mg/5 mL', 'suspension'],
  ]),
  ...drug('Cefdinir', 'سيفدينير', 'cephalosporins', [
    ['300 mg', 'capsule'],
    ['125 mg/5 mL', 'suspension'],
  ]),
  ...drug('Cefpodoxime', 'سيفبودوكسيم', 'cephalosporins', [
    ['200 mg', 'tablet'],
    ['40 mg/5 mL', 'suspension'],
  ]),
  ...drug('Ceftriaxone', 'سيفترياكسون', 'cephalosporins', [
    ['500 mg', 'injection'],
    ['1 g', 'injection'],
  ]),
  ...drug('Cefotaxime', 'سيفوتاكسيم', 'cephalosporins', [['1 g', 'injection']]),
];

const OTHER_ANTIBACTERIALS = [
  ...drug('Azithromycin', 'أزيترومايسين', 'macrolides', [
    ['250 mg', 'capsule'],
    ['500 mg', 'tablet'],
    ['200 mg/5 mL', 'suspension'],
  ]),
  ...drug('Clarithromycin', 'كلاريترومايسين', 'macrolides', [
    ['250 mg', 'tablet'],
    ['500 mg', 'tablet'],
    ['125 mg/5 mL', 'suspension'],
    ['250 mg/5 mL', 'suspension'],
  ]),
  ...drug('Erythromycin', 'إريترومايسين', 'macrolides', [
    ['500 mg', 'tablet'],
    ['200 mg/5 mL', 'suspension'],
  ]),
  ...drug('Clindamycin', 'كليندامايسين', 'lincosamides', [
    ['150 mg', 'capsule'],
    ['300 mg', 'capsule'],
    ['600 mg/4 mL', 'injection'],
  ]),
  ...drug('Lincomycin', 'لينكومايسين', 'lincosamides', [
    ['500 mg', 'capsule'],
    ['600 mg/2 mL', 'injection'],
  ]),
  ...drug('Doxycycline', 'دوكسيسيكلين', 'tetracyclines', [['100 mg', 'capsule']]),
  ...drug('Tetracycline', 'تتراسيكلين', 'tetracyclines', [
    ['250 mg', 'capsule'],
    ['3%', 'ointment'],
  ]),
  ...drug('Minocycline', 'مينوسيكلين', 'tetracyclines', [['100 mg', 'capsule']]),
  ...drug('Ciprofloxacin', 'سيبروفلوكساسين', 'quinolones', [
    ['250 mg', 'tablet'],
    ['500 mg', 'tablet'],
    ['750 mg', 'tablet'],
    ['0.3%', 'eye_drops'],
    ['0.3%', 'ear_drops'],
  ]),
  ...drug('Levofloxacin', 'ليفوفلوكساسين', 'quinolones', [
    ['250 mg', 'tablet'],
    ['500 mg', 'tablet'],
    ['750 mg', 'tablet'],
  ]),
  ...drug('Ofloxacin', 'أوفلوكساسين', 'quinolones', [
    ['200 mg', 'tablet'],
    ['400 mg', 'tablet'],
    ['0.3%', 'eye_drops'],
  ]),
  ...drug('Moxifloxacin', 'موكسيفلوكساسين', 'quinolones', [
    ['400 mg', 'tablet'],
    ['0.5%', 'eye_drops'],
  ]),
  ...drug('Norfloxacin', 'نورفلوكساسين', 'quinolones', [['400 mg', 'tablet']]),
  ...drug(
    'Sulfamethoxazole + Trimethoprim',
    'سلفاميتوكسازول + تريميتوبريم',
    'sulfonamides',
    [
      ['400 mg/80 mg', 'tablet'],
      ['800 mg/160 mg', 'tablet'],
      ['200 mg/40 mg/5 mL', 'suspension'],
    ],
    { trade: ['Bactrim', 'باكتريم'] },
  ),
  ...drug('Gentamicin', 'جنتامايسين', 'aminoglycosides', [
    ['80 mg/2 mL', 'injection'],
    ['0.1%', 'cream'],
    ['0.3%', 'eye_drops'],
  ]),
  ...drug('Tobramycin', 'توبرامايسين', 'aminoglycosides', [
    ['0.3%', 'eye_drops'],
    ['0.3%', 'eye_ointment'],
  ]),
  ...drug(
    'Metronidazole',
    'ميترونيدازول',
    'nitroimidazoles',
    [
      ['250 mg', 'tablet'],
      ['500 mg', 'tablet'],
      ['125 mg/5 mL', 'suspension'],
      ['500 mg', 'vaginal_tablet'],
      ['0.75%', 'gel'],
    ],
    { trade: ['Flagyl', 'فلاجيل'] },
  ),
  ...drug('Tinidazole', 'تينيدازول', 'nitroimidazoles', [['500 mg', 'tablet']]),
  ...drug('Secnidazole', 'سيكنيدازول', 'nitroimidazoles', [['500 mg', 'tablet']]),
  ...drug('Nitrofurantoin', 'نتروفورانتوئين', 'other-antibacterials', [['100 mg', 'capsule']]),
  ...drug('Fosfomycin', 'فوسفومايسين', 'other-antibacterials', [['3 g', 'sachet']]),
  ...drug('Fusidic acid', 'حمض الفوسيديك', 'other-antibacterials', [
    ['2%', 'cream'],
    ['2%', 'ointment'],
    ['1%', 'eye_drops'],
  ]),
  ...drug('Mupirocin', 'موبيروسين', 'other-antibacterials', [['2%', 'ointment']]),
  ...drug('Chloramphenicol', 'كلورامفينيكول', 'other-antibacterials', [
    ['0.5%', 'eye_drops'],
    ['1%', 'eye_ointment'],
  ]),
];

const TUBERCULOSIS = [
  ...drug('Isoniazid', 'إيزونيازيد', 'antituberculars', [['300 mg', 'tablet']]),
  ...drug('Rifampicin', 'ريفامبيسين', 'antituberculars', [
    ['150 mg', 'capsule'],
    ['300 mg', 'capsule'],
  ]),
  ...drug('Ethambutol', 'إيتامبوتول', 'antituberculars', [['400 mg', 'tablet']]),
  ...drug('Pyrazinamide', 'بيرازيناميد', 'antituberculars', [['500 mg', 'tablet']]),
];

const FUNGI_VIRUSES_PARASITES = [
  ...drug('Fluconazole', 'فلوكونازول', 'antifungals', [
    ['50 mg', 'capsule'],
    ['150 mg', 'capsule'],
    ['50 mg/5 mL', 'suspension'],
  ]),
  ...drug('Itraconazole', 'إيتراكونازول', 'antifungals', [['100 mg', 'capsule']]),
  ...drug('Terbinafine', 'تيربينافين', 'antifungals', [
    ['250 mg', 'tablet'],
    ['1%', 'cream'],
  ]),
  ...drug('Clotrimazole', 'كلوتريمازول', 'antifungals', [
    ['1%', 'cream'],
    ['1%', 'solution'],
    ['100 mg', 'vaginal_tablet'],
    ['500 mg', 'vaginal_tablet'],
  ]),
  ...drug('Miconazole', 'ميكونازول', 'antifungals', [
    ['2%', 'cream'],
    ['2%', 'oral_gel'],
    ['200 mg', 'vaginal_tablet'],
  ]),
  ...drug('Ketoconazole', 'كيتوكونازول', 'antifungals', [
    ['2%', 'cream'],
    ['2%', 'shampoo'],
  ]),
  ...drug('Nystatin', 'نيستاتين', 'antifungals', [
    ['100000 IU/mL', 'suspension'],
    ['100000 IU', 'vaginal_tablet'],
  ]),
  ...drug('Acyclovir', 'أسيكلوفير', 'antivirals', [
    ['200 mg', 'tablet'],
    ['400 mg', 'tablet'],
    ['800 mg', 'tablet'],
    ['200 mg/5 mL', 'suspension'],
    ['5%', 'cream'],
    ['3%', 'eye_ointment'],
  ]),
  ...drug('Valaciclovir', 'فالاسيكلوفير', 'antivirals', [
    ['500 mg', 'tablet'],
    ['1 g', 'tablet'],
  ]),
  ...drug('Oseltamivir', 'أوسيلتاميفير', 'antivirals', [['75 mg', 'capsule']]),
  ...drug('Albendazole', 'ألبيندازول', 'antiparasitics', [
    ['400 mg', 'tablet'],
    ['100 mg/5 mL', 'suspension'],
  ]),
  ...drug('Mebendazole', 'ميبيندازول', 'antiparasitics', [
    ['100 mg', 'tablet'],
    ['100 mg/5 mL', 'suspension'],
  ]),
  ...drug('Praziquantel', 'برازيكوانتيل', 'antiparasitics', [['600 mg', 'tablet']]),
  ...drug('Ivermectin', 'إيفرمكتين', 'antiparasitics', [['3 mg', 'tablet']]),
  ...drug('Hydroxychloroquine', 'هيدروكسي كلوروكين', 'antirheumatics', [['200 mg', 'tablet']]),
  ...drug('Permethrin', 'بيرميثرين', 'scabies-lice', [
    ['5%', 'cream'],
    ['1%', 'lotion'],
  ]),
];

export const INFECTION_2026_1: readonly DrugItem[] = [
  ...PENICILLINS,
  ...CEPHALOSPORINS,
  ...OTHER_ANTIBACTERIALS,
  ...TUBERCULOSIS,
  ...FUNGI_VIRUSES_PARASITES,
];
