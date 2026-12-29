import type { Direction } from '../providers/direction-provider.tsx';

export const WORDS: Record<
  Direction,
  { label: string; groups: string; edit: string; done: string; hint: string; none: string }
> = {
  rtl: {
    label: 'ماذا يُسجَّل',
    groups: 'أنواع ما يُسجَّل',
    edit: 'غيّر المفضلة',
    done: 'تم الاختيار',
    hint: 'اضغط ما تريده في مفضلتك، واضغطه ثانية لتزيله.',
    none: 'مفضلتك فارغة هنا.',
  },
  ltr: {
    label: 'What is recorded',
    groups: 'Kinds of record',
    edit: 'Change favourites',
    done: 'Done',
    hint: 'Press what you want among your favourites, and press it again to take it out.',
    none: 'You have no favourites here.',
  },
};
