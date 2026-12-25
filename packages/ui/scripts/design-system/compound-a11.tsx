// The components of the public pages and of verification (A-11a) as the design-system bundle offers
// them: a canvas gives words only, so the buttons and the drawn map are made here.
import {
  BookingDays,
  Button,
  DoctorCard as CodeDoctorCard,
  MapBox as CodeMapBox,
  PaperRow as CodePaperRow,
  type DoctorCardProps,
  type MapBoxProps,
  type PaperRowProps,
  TimeButton,
} from '../../src/index.ts';

export { BookingDays, TimeButton };

const nothing = () => undefined;

export function DoctorCard({
  nextLabel,
  nextValue,
  actionLabel,
  actionVariant = 'primary',
  ...rest
}: Omit<DoctorCardProps, 'next' | 'action' | 'className'> & {
  nextLabel?: string;
  nextValue?: string;
  actionLabel?: string;
  actionVariant?: 'primary' | 'secondary';
}) {
  return (
    <CodeDoctorCard
      {...rest}
      next={
        nextLabel === undefined || nextValue === undefined
          ? undefined
          : { label: nextLabel, value: nextValue }
      }
      action={
        actionLabel === undefined ? undefined : (
          <Button variant={actionVariant}>{actionLabel}</Button>
        )
      }
    />
  );
}

export function PaperRow({
  readOnly = false,
  ...rest
}: Omit<PaperRowProps, 'onPick' | 'className'> & { readOnly?: boolean }) {
  return <CodePaperRow {...rest} onPick={readOnly ? undefined : nothing} />;
}

export function MapBox({
  open = false,
  askLabel,
  ...rest
}: Omit<MapBoxProps, 'children' | 'ask' | 'className'> & { open?: boolean; askLabel?: string }) {
  if (open) {
    return (
      <CodeMapBox {...rest}>
        <div className="size-full bg-status-success-bg" />
      </CodeMapBox>
    );
  }
  return (
    <CodeMapBox {...rest} ask={askLabel === undefined ? undefined : <Button>{askLabel}</Button>} />
  );
}
