// What a «صندوقي» write answered, as one note (slice A-06-12; screen contract rows «صندوقي»): the
// code or the validation reason in words; `exceeds_drawer` never carries the figure (the blind
// close). A lost answer is `offline`: the count keeps its command for the retry.
import type { BillingKey } from '@shifa/i18n';
import { Callout } from '@shifa/ui';
import type { BillingFailure } from '../errors.ts';
import { useBillingText } from '../text.ts';

const WORDS: Record<string, BillingKey> = {
  exceeds_drawer: 'drawerErrExceeds',
  session_not_open: 'drawerErrNotOpen',
  session_already_open: 'drawerErrAlreadyOpen',
  previous_not_closed: 'drawerErrPrevious',
  already_counted: 'drawerErrCounted',
  currency_off: 'drawerErrCurrencyOff',
  archived_category: 'drawerErrCategory',
  note_value: 'drawerErrNoteValue',
  forbidden: 'accForbidden',
  own_session: 'sessionsErrOwn',
  not_awaiting: 'sessionsErrNotAwaiting',
  not_not_closed: 'sessionsErrNotNotClosed',
};

export function DrawerProblem({ failure }: { failure: BillingFailure }) {
  const text = useBillingText();
  if (failure.kind === 'offline') {
    return (
      <Callout tone="danger" icon="wifi-slash" data-kind="offline" title={text('accLostTitle')}>
        {text('accLostText')}
      </Callout>
    );
  }
  const kind = failure.reason ?? failure.code;
  return (
    <Callout tone="danger" data-kind={kind}>
      {text(WORDS[kind] ?? 'drawerErrFailed')}
    </Callout>
  );
}
