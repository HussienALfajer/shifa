// The codes that invoices, prices and dental plans share, in words (spec A-12 criterion 36).

type Words = Readonly<Record<string, string>>;

export const CURRENCY: Words = { SYP: 'ليرة سورية', TRY: 'ليرة تركية', USD: 'دولار أمريكي' };
export const DISCOUNT: Words = { amount: 'مبلغ', percent: 'نسبة' };
export const DISCOUNT_REASON: Words = {
  humanitarian: 'حالة إنسانية',
  relative_or_staff: 'قريب أو من الفريق',
  price_correction: 'تصحيح سعر',
  other: 'غير ذلك',
};

/** What a movement of cash was. */
export const MOVEMENT: Words = {
  sale: 'قبض',
  refund: 'ردّ',
  expense: 'مصروف',
  safe_deposit: 'نقل إلى الخزنة',
  float_adjustment: 'تعديل رصيد البداية',
  change: 'باقٍ أُعيد للمريض',
  doctor_payout: 'دفعة لطبيب',
};
