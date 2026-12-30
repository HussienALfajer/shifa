// A treatment's line by its name and its teeth (slice B-02-08): «تاج زيركون، 46».
import type { PlanWords } from '../plans/place.ts';

export const withTeeth = (
  { at }: Pick<PlanWords, 'at'>,
  { name, teeth }: { readonly name: string; readonly teeth: readonly number[] },
): string => (teeth.length === 0 ? name : `${name}، ${at({ teeth: [...teeth], area: null })}`);
