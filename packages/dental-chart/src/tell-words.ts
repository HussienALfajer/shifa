// The words a patient reads of what was recorded (spec B-01b criteria 7, 8): plain Arabic, no letters
// of surfaces and no term of the trade. The rest of the package is codes; these are here because the
// server writes them into the copy it sends and into the paper, where no later wording changes them.
// Approved with the drawings (owner, 2026-12-28).
import type { ExtractionReason, Item } from './items.ts';

type Words = Partial<Record<Item, string>>;

/** What was found, in a sentence. */
export const FOUND: Words = {
  fracture: 'في السن كسر.',
  root_remnant: 'بقي من السن جذره فقط.',
  periapical_lesion: 'حول طرف الجذر التهاب في العظم.',
  mobility: 'السن يتحرك أكثر من الطبيعي.',
  impacted: 'السن لم يخرج إلى مكانه.',
  partly_erupted: 'السن لم يكتمل خروجه بعد.',
  watch: 'نراقب هذا السن في الزيارات القادمة.',
};
/** The same as a heading. */
export const TITLE: Words = {
  fracture: 'سن مكسور',
  root_remnant: 'بقايا جذر',
  periapical_lesion: 'التهاب حول الجذر',
  mobility: 'سن متحرك',
  impacted: 'سن لم يخرج',
  partly_erupted: 'سن لم يكتمل خروجه',
  watch: 'سن نراقبه',
};
/** What we will do; what has a sentence of its own in tell.ts is not here. */
export const DO: Words = {
  pulpotomy: 'نزيل الجزء المصاب من عصب السن.',
  steel_crown: 'نغطي السن بتاج معدني يحميه.',
  veneer: 'نضع قشرة رقيقة على وجه السن.',
  post_core: 'نثبّت داخل الجذر وتدًا يحمل السن.',
  sealant: 'ندهن مادة تسدّ شقوق السن وتحميه من النخر.',
  fluoride_varnish: 'ندهن الفلورايد ليقوى السن.',
  space_maintainer: 'نضع قطعة صغيرة تحفظ المكان للسن القادم.',
};
/** The dentist's reason, as the patient understands it. */
export const WHY: Readonly<Record<ExtractionReason, string>> = {
  unrestorable_caries: 'لأن النخر كبير ولم يبقَ ما يكفي من السن لترميمه.',
  unrestorable_fracture: 'لأن كسره لا يمكن إصلاحه.',
  gum_mobility: 'لأنه تخلخل بسبب مرض اللثة.',
  impaction: 'لأنه عالق في العظم ولا يستطيع الخروج.',
  orthodontic_request: 'لأن طبيب التقويم طلب ذلك.',
  milk_tooth_due: 'لأنه سن لبني حان وقت سقوطه.',
};
/** What is in the mouth, in a list. */
export const HAS: Words = {
  filling: 'فيه حشوة',
  root_canal: 'عولجت جذوره',
  crown: 'مغطى بتاج',
  implant: 'زرعة مكان السن',
  extracted: 'سن مقلوع',
  missing: 'سن غير موجود',
  bridge: 'جزء من جسر',
  steel_crown: 'مغطى بتاج معدني',
  veneer: 'على وجهه قشرة',
  post_core: 'فيه وتد يحمله',
  pulpotomy: 'عولج عصبه',
  sealant: 'عليه مادة تحميه من النخر',
  fluoride_varnish: 'دُهن بالفلورايد',
  space_maintainer: 'فيه حافظ للمكان',
};
/** What is planned, in a list. */
export const PLAN: Words = {
  filling: 'حشوة',
  root_canal: 'تنظيف الجذور وحشوها',
  crown: 'تاج',
  implant: 'زرعة',
  extracted: 'قلع',
  bridge: 'جسر',
  steel_crown: 'تاج معدني',
  veneer: 'قشرة',
  post_core: 'وتد داخل الجذر',
  pulpotomy: 'علاج عصب السن اللبني',
  sealant: 'مادة تحمي من النخر',
  fluoride_varnish: 'فلورايد',
  space_maintainer: 'حافظ للمكان',
};
export const WIDE = {
  scaling: 'تنظيف الأسنان من القلح وتلميعها',
  full: 'طقم أسنان كامل متحرك',
  partial: 'جهاز أسنان متحرك',
} as const;
