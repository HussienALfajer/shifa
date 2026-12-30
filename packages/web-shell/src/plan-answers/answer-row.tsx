// One patient on «ردود جديدة من التطبيق» (slice B-02-05; design/screens/dental-plans/answers): who, what
// they said and when, whom to call, then where it is dealt with and «تمت متابعته».
import { Badge, Button } from '@shifa/ui';
import { telUrl } from '../appointments/links.ts';
import { joined } from '../appointments/text.ts';
import type { PlanWords } from '../clinical/plans/place.ts';
import { nationalPhone } from '../patients/format.ts';
import type { AppAnswer } from './data.ts';
import { type Clock, momentOf, nameOf, saidLine, useAnswersText } from './words.ts';

const FACT = 'text-caption leading-body text-text-muted';

export interface RowActs {
  readonly open: (answer: AppAnswer) => void;
  /** Null: the member sees no appointments. */
  readonly openAppointment: ((answer: AppAnswer) => void) | null;
  readonly followUp: (answer: AppAnswer) => void;
  /** Without a connection, or while another is followed up. */
  readonly isLocked: boolean;
}

export function AnswerRow({
  answer,
  branch,
  at,
  clock,
  acts,
  isBusy,
}: {
  answer: AppAnswer;
  /** Of the plan, where the list is of several; else empty. */
  branch: string;
  at: PlanWords['at'];
  clock: Clock;
  /** Null: a support session, which looks. */
  acts: RowActs | null;
  /** Its «تمت متابعته» is on its way. */
  isBusy: boolean;
}) {
  const text = useAnswersText();
  const { patient, phone, takesBack } = answer;
  const name = nameOf(text, answer);
  const line = saidLine(text, at, answer, clock);
  const openAppointment = takesBack === null ? null : (acts?.openAppointment ?? null);
  return (
    <li
      data-testid="plan-answer"
      className="flex flex-wrap items-center gap-x-4 gap-y-3 py-3 max-md:flex-col max-md:items-stretch"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <h2 className="m-0 min-w-0 break-words text-body leading-body font-semibold">{name}</h2>
          <span className={FACT}>
            {joined(text('file', { number: String(patient.fileNumber) }), branch)}
          </span>
        </div>
        {line !== '' && <p className="m-0 text-body leading-body">{line}</p>}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className={FACT}>{momentOf(text, answer.at, clock)}</span>
          {phone !== null && (
            <a
              href={telUrl(phone)}
              className="rounded-control py-2 text-body leading-body text-brand-primary underline underline-offset-4 outline-none focus-visible:outline-2 focus-visible:outline-border-focus"
            >
              <bdi dir="ltr" className="whitespace-nowrap">
                {nationalPhone(phone)}
              </bdi>
            </a>
          )}
          {takesBack !== null && (
            <Badge tone="warning" icon="warning">
              {text('stays')}
            </Badge>
          )}
        </div>
      </div>
      {acts !== null && (
        <div className="flex flex-wrap items-center gap-3 max-md:justify-end">
          {openAppointment !== null && (
            <Button
              disabled={acts.isLocked}
              aria-label={text('openAppointmentOf', { name })}
              onClick={() => {
                openAppointment(answer);
              }}
            >
              {text('openAppointment')}
            </Button>
          )}
          {/* The plan says what else is done in that appointment. */}
          <Button
            disabled={acts.isLocked}
            aria-label={text('openPlanOf', { name })}
            onClick={() => {
              acts.open(answer);
            }}
          >
            {text('openPlan')}
          </Button>
          <Button
            variant="ghost"
            startIcon="check"
            disabled={acts.isLocked}
            loading={isBusy}
            aria-label={text('handledOf', { name })}
            onClick={() => {
              acts.followUp(answer);
            }}
          >
            {text('handled')}
          </Button>
        </div>
      )}
    </li>
  );
}
