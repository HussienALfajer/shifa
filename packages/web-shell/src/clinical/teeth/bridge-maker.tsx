// Several neighbouring teeth become a bridge (the approved drawing «جسر»): which hold it, and which it
// replaces, as the rules propose them and the dentist corrects them.
import { type Role } from '@shifa/dental-chart';
import { Button, SegmentedControl } from '@shifa/ui';
import { CARD, QUIET, ROW } from './parts.tsx';
import { type DentalText, roleWord } from './text.ts';
import type { Recording } from './use-recording.ts';

export function BridgeMaker({ rec, text }: { rec: Recording; text: DentalText }) {
  const why = rec.whyNoBridge();
  /** A false tooth at the end of the span hangs from one side: that is its own role. */
  const rolesOf = (proposed: Role): Role[] => [
    'abutment',
    proposed === 'cantilever' ? 'cantilever' : 'pontic',
  ];
  return (
    <section aria-label={text('bridgeNew')} data-testid="bridge-maker" className={CARD}>
      <h2 className="m-0 text-body leading-heading font-semibold">
        {text(rec.layer === 'planned' ? 'bridgePlanned' : 'bridgeExisting')}
      </h2>
      <p className={QUIET}>{text('bridgeHint')}</p>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {rec.units.map((u) => (
          <li key={u.tooth} className="flex items-center gap-3">
            <b dir="ltr" className="min-w-10 text-center text-body font-semibold tabular-nums">
              {u.tooth}
            </b>
            <SegmentedControl
              aria-label={text('bridgeRole', { number: String(u.tooth) })}
              items={rolesOf(u.proposed).map((r) => ({ value: r, label: roleWord(text, r) }))}
              value={u.role}
              onValueChange={(next) => {
                rec.setRole(u.tooth, next as Role);
              }}
            />
          </li>
        ))}
      </ul>
      {why !== null && (
        <p role="status" className="m-0 text-200 leading-body text-status-danger-fg">
          {`${why}.`}
        </p>
      )}
      <div className={ROW}>
        <Button variant="primary" disabled={why !== null} onClick={rec.saveBridge}>
          {text('bridgeSave')}
        </Button>
        <Button variant="ghost" onClick={rec.drop}>
          {text('cancel')}
        </Button>
      </div>
    </section>
  );
}
