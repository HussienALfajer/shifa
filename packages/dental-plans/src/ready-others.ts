// Shifa's ready treatments: what is not a filling, a root, a crown nor a denture.
import { GROWN, type ReadyTreatment, ready } from './ready-kinds.ts';

const root = 'root_canal';

export const OTHERS: readonly ReadyTreatment[] = [
  ready(
    'veneer_porcelain',
    'cosmetic',
    ['وجه خزفي', 'قشرة خزفية على وجه السن', 'Porcelain veneer'],
    60,
    { on: ['veneer', 'porcelain'], teeth: ['front', 'premolar'], lab: true },
  ),
  ready(
    'veneer_composite',
    'cosmetic',
    ['وجه ضوئي', 'قشرة بيضاء تُبنى على وجه السن', 'Composite veneer'],
    45,
    { on: ['veneer', 'composite'], teeth: ['front', 'premolar'] },
  ),
  ready(
    'whitening_clinic',
    'cosmetic',
    ['تبييض في العيادة', 'تبييض الأسنان في العيادة', 'In-office whitening'],
    60,
    { per: 'mouth', consent: 'whitening' },
  ),
  ready(
    'whitening_home',
    'cosmetic',
    ['تبييض منزلي بالقوالب', 'تبييض الأسنان في البيت بقوالب خاصة', 'Take-home whitening'],
    30,
    { per: 'mouth', lab: true, consent: 'whitening' },
  ),
  ready('extraction', 'surgery', ['قلع بسيط', 'قلع سن', 'Simple extraction'], 30, {
    on: ['extracted'],
    teeth: GROWN,
    consent: 'extraction',
  }),
  ready(
    'extraction_surgical',
    'surgery',
    ['قلع جراحي', 'قلع سن بعملية صغيرة', 'Surgical extraction'],
    60,
    { on: ['extracted'], teeth: GROWN, consent: 'extraction' },
  ),
  ready(
    'extraction_wisdom',
    'surgery',
    ['قلع رحى ثالثة منطمرة', 'قلع ضرس عقل مدفون', 'Extraction of an impacted wisdom tooth'],
    90,
    { on: ['extracted'], teeth: ['molar'], consent: 'extraction' },
  ),
  ready('abscess_drain', 'surgery', ['تصريف خراج', 'فتح خراج وتنظيفه', 'Abscess drainage'], 30, {
    per: 'visit',
    consent: 'general',
  }),
  ready(
    'implant_crown',
    'implants',
    ['زرعة مع تاجها', 'سن مزروع في العظم وفوقه تاج', 'Implant with its crown'],
    90,
    { on: ['implant'], teeth: GROWN, lab: true, consent: 'implant' },
  ),
  ready(
    'implant_alone',
    'implants',
    ['زرعة دون تاج', 'سن مزروع في العظم دون تاج', 'Implant without a crown'],
    90,
    { on: ['implant'], teeth: GROWN, consent: 'implant' },
  ),
  ready('bone_graft', 'implants', ['تطعيم عظمي', 'إضافة عظم مكان السن', 'Bone graft'], 60, {
    per: 'visit',
    consent: 'implant',
  }),
  ready('scaling', 'gums', ['تنظيف وتقليح', 'تنظيف الأسنان', 'Scaling and polishing'], 30, {
    on: ['scaling'],
    per: 'mouth',
  }),
  ready(
    'scaling_deep',
    'gums',
    ['تقليح عميق لربع الفم', 'تنظيف عميق تحت اللثة', 'Deep scaling, one quadrant'],
    45,
    { on: ['scaling'], per: 'quadrant' },
  ),
  ready('gum_shaping', 'gums', ['قص لثة', 'تعديل شكل اللثة', 'Gingivectomy'], 45, {
    per: 'visit',
    consent: 'general',
  }),
  ready('sealant', 'gums', ['سد وهاد', 'طبقة تحمي السن من التسوس', 'Fissure sealant'], 20, {
    on: ['sealant'],
  }),
  ready(
    'fluoride_tooth',
    'gums',
    ['طلاء فلورايد لسن', 'مادة تقوّي السن', 'Fluoride varnish, one tooth'],
    15,
    { on: ['fluoride_varnish'] },
  ),
  ready(
    'fluoride_mouth',
    'gums',
    ['طلاء فلورايد للفم كله', 'مادة تقوّي الأسنان كلها', 'Fluoride varnish, whole mouth'],
    20,
    { per: 'mouth' },
  ),
  ready(
    'milk_filling',
    'children',
    ['حشوة لسن لبني', 'حشوة لسن الطفل', 'Filling of a milk tooth'],
    30,
    { on: ['filling'], teeth: ['milk'] },
  ),
  ready(
    'pulpotomy',
    'children',
    ['بتر لب لسن لبني', 'علاج عصب سن الطفل', 'Pulpotomy of a milk tooth'],
    45,
    { on: ['pulpotomy'] },
  ),
  ready(
    'milk_root',
    'children',
    ['معالجة لبّية لسن لبني', 'سحب عصب سن الطفل', 'Pulpectomy of a milk tooth'],
    45,
    { on: ['root_canal'], teeth: ['milk'], consent: root },
  ),
  ready(
    'steel_crown',
    'children',
    ['تاج معدني جاهز', 'تاج معدني يحمي السن', 'Stainless steel crown'],
    45,
    { on: ['steel_crown'] },
  ),
  ready(
    'milk_extraction',
    'children',
    ['قلع سن لبني', 'قلع سن الطفل', 'Extraction of a milk tooth'],
    20,
    { on: ['extracted'], teeth: ['milk'], consent: 'extraction' },
  ),
  ready(
    'space_maintainer',
    'children',
    ['حافظ مسافة', 'جهاز يحفظ مكان السن الدائم', 'Space maintainer'],
    45,
    { on: ['space_maintainer'], lab: true },
  ),
  ready('ortho_fixed', 'orthodontics', ['تقويم ثابت', 'تقويم أسنان ثابت', 'Fixed braces'], 60, {
    per: 'mouth',
    consent: 'orthodontics',
  }),
  ready(
    'ortho_clear',
    'orthodontics',
    ['تقويم شفاف', 'تقويم أسنان بقوالب شفافة', 'Clear aligners'],
    45,
    { per: 'mouth', lab: true, consent: 'orthodontics' },
  ),
  ready(
    'ortho_removable',
    'orthodontics',
    ['تقويم متحرك', 'جهاز تقويم متحرك', 'Removable orthodontic appliance'],
    45,
    { per: 'mouth', lab: true, consent: 'orthodontics' },
  ),
  ready(
    'ortho_retainer',
    'orthodontics',
    ['مثبّت بعد التقويم', 'جهاز يثبّت الأسنان بعد التقويم', 'Orthodontic retainer'],
    30,
    { per: 'mouth', lab: true },
  ),
  ready(
    'ortho_visit',
    'orthodontics',
    ['زيارة متابعة تقويم', 'زيارة شدّ التقويم', 'Orthodontic follow-up visit'],
    20,
    { per: 'visit' },
  ),
  ready('xray_small', 'xray', ['صورة شعاعية لسن', 'صورة أشعة صغيرة', 'Periapical X-ray'], 10, {
    per: 'visit',
  }),
  ready('xray_panorama', 'xray', ['صورة بانورامية', 'صورة أشعة للفم كله', 'Panoramic X-ray'], 15, {
    per: 'visit',
  }),
  ready('xray_3d', 'xray', ['صورة شعاعية ثلاثية الأبعاد', 'صورة أشعة مجسّمة', 'Cone-beam CT'], 20, {
    per: 'visit',
  }),
  ready(
    'pain_relief',
    'other',
    ['علاج إسعافي للألم', 'تسكين ألم السن', 'Emergency pain relief'],
    30,
    {
      per: 'visit',
    },
  ),
  ready(
    'night_guard',
    'other',
    ['حارس ليلي', 'قالب يحمي الأسنان من الصرير ليلًا', 'Night guard'],
    30,
    {
      per: 'mouth',
      lab: true,
    },
  ),
];
