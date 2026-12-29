import type { Direction } from '../providers/direction-provider.tsx';

export const WORDS: Record<
  Direction,
  {
    empty: string;
    gone: string;
    surfaces: (n: string) => string;
    together: string;
    and: string;
    join: string;
  }
> = {
  rtl: {
    empty: 'اضغط أي سن على الرسم، أو اكتب رقمه. يظهر هنا مكبّرًا مع جهاته.',
    gone: 'لا سن هنا، فلا جهات تُختار.',
    surfaces: (n) => `جهات السن ${n}`,
    together: 'الثلاث معًا',
    and: ' و',
    join: '، ',
  },
  ltr: {
    empty:
      'Press any tooth on the drawing, or type its number. It shows here enlarged, with its surfaces.',
    gone: 'No tooth stands here, so there are no surfaces to choose.',
    surfaces: (n) => `Surfaces of tooth ${n}`,
    together: 'All three',
    and: ' and ',
    join: ', ',
  },
};
