// Who answers for the patient, wherever answers are said or confirmed.
import { Input, Radio, RadioGroup, Select } from '@shifa/ui';
import { Line } from '../plans/frame.tsx';
import type { Care, Speaker } from './model.ts';

const KIN = [
  'الأب',
  'الأم',
  'الجد',
  'الجدة',
  'الزوج أو الزوجة',
  'الابن أو الابنة',
  'ولي بحكم قضائي',
];
export function Who({
  care: { child, she, speaker },
  framed = false,
  onSpeaker,
}: {
  care: Care;
  /** A box of its own; else it stands inside another. */
  framed?: boolean;
  onSpeaker: (s: Speaker) => void;
}) {
  return (
    <section
      id="who"
      className={framed ? 'c-group border-border-default bg-bg-surface' : 'c-stack'}
      aria-label="من يجيب؟"
    >
      {child ? (
        <>
          <h2>من يجيب؟</h2>
          <Line icon="users">العمر دون 18 سنة، فيجيب ولي الأمر.</Line>
        </>
      ) : (
        <RadioGroup
          label="من يجيب؟"
          value={speaker.self ? 'self' : 'other'}
          onValueChange={(v) => {
            onSpeaker({ ...speaker, self: v === 'self' });
          }}
          orientation="horizontal"
        >
          <Radio value="self">{she ? 'المريضة نفسها' : 'المريض نفسه'}</Radio>
          <Radio value="other">{she ? 'شخص آخر عنها' : 'شخص آخر عنه'}</Radio>
        </RadioGroup>
      )}
      {speaker.self ? null : (
        <div className="b2-pair">
          <Input
            label="اسم من يجيب"
            required
            value={speaker.name}
            onValueChange={(name) => {
              onSpeaker({ ...speaker, name });
            }}
          />
          <Select
            label="صلته بالمريض"
            required
            items={KIN.map((v) => ({ value: v, label: v }))}
            value={speaker.kin || null}
            onValueChange={(kin) => {
              onSpeaker({ ...speaker, kin: kin ?? '' });
            }}
          />
        </div>
      )}
    </section>
  );
}
