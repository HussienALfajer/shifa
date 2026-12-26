// Why a super admin acts on a person's account (ADR-0069): one of the contract's reasons, sent with
// the action and kept in its audit row. Codes only: no free text that could name somebody.
import type { CommonKey } from '@shifa/i18n';
import { Radio, RadioGroup } from '@shifa/ui';
import { useText } from '../text.ts';
import type { HelpReason } from './data.ts';

const REASONS = {
  lost_access: 'helpReasonLost',
  suspected_misuse: 'helpReasonMisuse',
  other: 'helpReasonOther',
} as const satisfies Record<HelpReason, CommonKey>;

export function HelpReasonChoice({
  value,
  onChange,
}: {
  value: HelpReason;
  onChange: (reason: HelpReason) => void;
}) {
  const text = useText();
  return (
    <RadioGroup
      label={text('helpReason')}
      value={value}
      onValueChange={(v) => {
        onChange(v as HelpReason);
      }}
    >
      {Object.entries(REASONS).map(([reason, word]) => (
        <Radio key={reason} value={reason}>
          {text(word)}
        </Radio>
      ))}
    </RadioGroup>
  );
}
