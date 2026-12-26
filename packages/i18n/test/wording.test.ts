// The interface speaks to men and women alike (walk 2026-12-26): no message orders one woman
// («أضيفي», «اختاري»). Written neutrally: «يلزم اختيار…», «تُضاف…», «يُعطى المريض».
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const AR = new URL('../src/locales/ar/', import.meta.url);
/** Orders to a woman: an imperative ending in «ي», with or without a pronoun after it. */
const TO_A_WOMAN =
  /(?<![\u0600-\u06FF])(?:و|ف|ثم )?(?:أضيفي|اكتبي|اختاري|اطلبي|أدخلي|افتحي|أغلقي|أعيدي|أعطي|حاولي|راجعي|اقبضي|تحقّقي|تأكّدي|اضغطي|انتظري|احفظي|عدّلي|احذفي|ارجعي|سجّلي|أرسلي|اطبعي|ابحثي)(?:ه|ها|هم)?(?![\u0600-\u06FF])/;

describe('the wording of the Arabic messages', () => {
  it.each(readdirSync(AR))('%s orders nobody as a woman', (file) => {
    const messages = JSON.parse(readFileSync(new URL(file, AR), 'utf8')) as Record<string, string>;
    const found = Object.entries(messages).filter(([, message]) => TO_A_WOMAN.test(message));
    expect(found).toEqual([]);
  });
});
