// How the words of a recorded allergy are read (spec A-08 criterion 15; audit PAT-01). The agent is
// free text: «بنسلين وسلفا», «حساسية شديدة من البنسلين», «Augmentin 625mg».

/** A word in every way it is read; a listed name's has one. */
export type Word = readonly string[];
export type Phrase = readonly Word[];

type Fold = (text: string) => string;

const WORD = /[\p{L}\p{M}]+|\p{N}+/gu;
/** «ال», and «و», «ب» or «ل» before it: «والسلفا» is «سلفا». */
const PREFIX = /^(?:وال|بال|لل|ال)(?=.{3})/u;
/**
 * «و» of a word without an article, «وسلفا»; it may be the word's own, «وارفارين». Not «ب» or «ل»:
 * «بنسلين» without its first letter is the insulin of a careless hand.
 */
const AND = /^و(?=.{3})/u;
const ARABIC = /^\p{Script=Arabic}+$/u;
const LONG_VOWELS = /[اوي]/gu;
const NUMBER = /^\p{N}+$/u;

/**
 * A word as it is compared: folded, without its article and, for a long Arabic word, without its
 * long vowels, which is how the same foreign name is spelled in several ways («بنسلين», «بنسيلين»).
 */
function keyOf(word: string): string {
  const bare = ARABIC.test(word) ? word.replace(PREFIX, '') : word;
  if (!ARABIC.test(bare) || bare.length < 5) return bare;
  const bones = bare.replace(LONG_VOWELS, '');
  return bones.length >= 4 ? bones : bare;
}

const wordsOf = (fold: Fold, text: string) => fold(text).toLowerCase().match(WORD) ?? [];

/** A listed name, read one way. */
export const phraseOf = (fold: Fold, text: string): Phrase =>
  wordsOf(fold, text).map((w) => [keyOf(w)]);

/** What a person typed: a word that may begin with «and» is read without it as well. */
export const typedPhrase = (fold: Fold, text: string): Phrase =>
  wordsOf(fold, text).map((word) =>
    AND.test(word) ? [keyOf(word), keyOf(word.replace(AND, ''))] : [keyOf(word)],
  );

const same = (a: Word | undefined, b: Word) => a?.some((key) => b.includes(key)) === true;

/** Where `part` stands in `whole`, word for word; a phrase of a letter or two says nothing. */
export function placesOf(whole: Phrase, part: Phrase): number[] {
  if (part.map(([key]) => key).join('').length < 3 || part.length > whole.length) return [];
  return whole.flatMap((_, at) => (part.every((word, i) => same(whole[at + i], word)) ? [at] : []));
}

export const holds = (whole: Phrase, part: Phrase) => placesOf(whole, part).length > 0;

/**
 * Words that say how the allergy is, never what it is to. Only words that cannot widen it belong
 * here: not «كل», «أدوية», «أخرى» or «إلا», which reach agents nobody compared (`familyWords` reads
 * «مشتقات»).
 */
const AROUND = [
  'و أو من ومن على وعلى ضد تجاه مع ومع عند عنده عندها لديه لديها',
  'حساسية تحسس يتحسس تتحسس متحسس متحسسة دواء دوائية مادة',
  'شديدة شديد خفيفة خفيف متوسطة متوسط قوية قوي سابقة قديمة معروفة',
  'طفح جلدي حكة شرى',
  'حبوب حبة إبرة شراب كبسول كبسولات ملغ مغ غ مل',
  'allergy allergic allergies to the and or severe moderate mild known rash itching hives',
  'tablet tablets capsule capsules syrup injection mg mcg g ml',
].join(' ');

/** «مشتقات البنسلين»: the family of the name after it. */
const FAMILY_OF = 'مشتقات مركبات مجموعة عائلة';
/** «البنسلين ومشتقاته»: of the name before it. */
const ITS_FAMILY = 'مشتقاته مشتقاتها مركباته مركباتها مجموعته مجموعتها عائلته عائلتها';

/**
 * Finds the words that widen a name to its family. They are understood only right beside one of the
 * `names` given, those compared as a whole drug group: of any other («مشتقات البيض») they reach what
 * nobody compared.
 */
export function familyWords(fold: Fold): (own: Phrase, names: readonly Phrase[]) => number[] {
  const before = new Set(phraseOf(fold, FAMILY_OF).flat());
  const after = new Set(phraseOf(fold, ITS_FAMILY).flat());
  return (own, names) => {
    const beside = names.flatMap((name) =>
      placesOf(own, name).flatMap((at) => {
        const next = at + name.length;
        return [
          { at: at - 1, words: before },
          { at: own[next]?.includes('و') ? next + 1 : next, words: after },
        ];
      }),
    );
    return beside.flatMap(({ at, words }) => (own[at]?.some((k) => words.has(k)) ? [at] : []));
  };
}

/**
 * What stands between two substances of a drug's name: «+», «/», «مع», «و» alone or before a word. A
 * hyphen only between two long words: «Solu-Medrol» is one name.
 */
const BETWEEN =
  /[+/&,،]|(?<!\p{L})(?:و|مع|and|with)(?!\p{L})|(?<=\s)(?=و\p{L}{3})|(?<=\p{L}{6})\s*-\s*(?=\p{L}{6})/iu;

/** A strength, a form or a salt: none is a substance of its own. */
const FORMS = [
  'unit units iu meq dose doses hour day sodium hydrochloride hcl',
  'cream ointment gel emulgel lotion drop drops eye ear nasal oral spray inhaler nebuliser solution',
  'suspension suppository sachet effervescent chewable sublingual vaginal shampoo mouthwash forte',
  'extra retard sr xr er cr mr adult adults child children infant infants',
  'وحدة جرعة ساعة صوديوم هيدروكلوريد كريم مرهم جل هلام غسول قطرة قطرات عينية أذنية أنفية فموية',
  'بخاخ محلول معلق تحميلة تحاميل كيس أكياس فوار مضغ شامبو غسولات فورت أطفال رضع كبار للأطفال للكبار',
].join(' ');

/** «كلافولانيك» of «حمض الكلافولانيك», «Clavulanate» of «Clavulanic acid»: a long word begins alike. */
function beginsAlike(a: Phrase, b: Phrase): boolean {
  const stems = (p: Phrase) => p.flat().flatMap((k) => (k.length < 5 ? [] : [k.slice(0, 5)]));
  const ofB = new Set(stems(b));
  return stems(a).some((stem) => ofB.has(stem));
}

/**
 * Tells whether a drug's name, one of several substances, has a part that stands in none of `names`
 * and is no piece of `pieces`, those of the listed combinations it was compared as. A name of one
 * substance, whatever strength, form or salt is beside it, has none.
 */
export function unknownPart(
  fold: Fold,
): (name: string, names: readonly Phrase[], pieces: readonly Phrase[]) => boolean {
  const forms = new Set(phraseOf(fold, FORMS).flat());
  const around = aroundWords(fold);
  const says = (word: Word) => !around(word) && !word.some((key) => forms.has(key));
  return (name, names, pieces) => {
    const parts = name.split(BETWEEN).map((part) => typedPhrase(fold, part));
    if (parts.filter((part) => part.some(says)).length < 2) return false;
    const whole = parts.flat();
    const taken = new Set(
      names.flatMap((n) => placesOf(whole, n).flatMap((at) => n.map((_, i) => at + i))),
    );
    let start = 0;
    return parts.some((part) => {
      const from = start;
      start += part.length;
      if (!part.some(says) || part.some((_, i) => taken.has(from + i))) return false;
      return !pieces.some((piece) => holds(part, piece) || beginsAlike(part, piece));
    });
  };
}

/** Tells the words that say nothing of the agent, a strength such as «625» among them. */
export function aroundWords(fold: Fold): (word: Word) => boolean {
  const known = new Set(phraseOf(fold, AROUND).flat());
  return (word) => word.some((key) => known.has(key) || NUMBER.test(key));
}
