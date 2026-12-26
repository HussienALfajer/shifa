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

/** None is chosen at the start: a likely one would be sent, and kept, unread. */
export function HelpReasonChoice({
  value,
  missing,
  onChange,
}: {
  value: HelpReason | null;
  /** The action was asked for without one. */
  missing: boolean;
  onChange: (reason: HelpReason) => void;
}) {
  const text = useText();
  return (
    <RadioGroup
      label={text('helpReason')}
      error={missing ? text('helpReasonMissing') : undefined}
      required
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
