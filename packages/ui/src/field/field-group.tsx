// The box around a text field and what stands beside it (an icon, a unit). Not UI SDK's InputGroup:
// that one keeps «filled» as React state and sets it in a listener that runs before the field's
// own. When another render was still on (a query's answer), React then drew the field with its old
// value between the two, and the first letter or number typed was lost (found in A-07-12).
import type { ComponentProps, MouseEvent } from 'react';

const INTERACTIVE = 'button, a[href], input, textarea, select, label, [tabindex]';

/** A press on the icon or the unit focuses the field, as a label would. */
function focusField(event: MouseEvent<HTMLDivElement>) {
  if (event.target instanceof Element && event.target.closest(INTERACTIVE) === null)
    event.currentTarget.querySelector<HTMLElement>('input, textarea')?.focus();
}

export function FieldGroup(props: ComponentProps<'div'>) {
  // A pointer's shortcut only: the keyboard reaches the field itself.
  // biome-ignore lint/a11y: the field inside is the control
  return <div {...props} onClick={focusField} />;
}
