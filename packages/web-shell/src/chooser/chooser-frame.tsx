// The shell of a signed-in person who works in no clinic now: the chooser's (A-01-07), and that of a
// suspended clinic's owner (A-12-06), whose page is wider. The mark, their name and «خروج»; no
// navigation, for nothing else is open to them.
import { Button, cn } from '@shifa/ui';
import type { ReactNode } from 'react';
import logoColour from '../../../../docs/brand/logo/shifa-logo-horizontal-color.svg';
import logoReverse from '../../../../docs/brand/logo/shifa-logo-horizontal-reverse.svg';
import { useText } from '../text.ts';
import { useSignOut } from '../use-sign-out.ts';

export function ChooserFrame({
  name,
  wide = false,
  action,
  children,
}: {
  name: string | undefined;
  /** A page of its own, not a column of cards. */
  wide?: boolean;
  /** Before the name. */
  action?: ReactNode;
  children: ReactNode;
}) {
  const text = useText();
  const signOutNow = useSignOut();
  const appName = text('appName');
  return (
    <div className="flex min-h-dvh flex-col bg-bg-app font-ui text-text-default">
      <header className="flex items-center gap-3 border-b border-border-default bg-bg-surface px-4 py-3 md:px-6">
        <img src={logoColour} alt={appName} className="h-auto w-(--shifa-width-24) dark:hidden" />
        <img
          src={logoReverse}
          alt={appName}
          className="hidden h-auto w-(--shifa-width-24) dark:block"
        />
        <span className="flex-1" />
        {action}
        {name !== undefined && <span className="text-body leading-body font-medium">{name}</span>}
        <Button size="sm" variant="ghost" startIcon="sign-out" onClick={signOutNow}>
          {text('signOutShort')}
        </Button>
      </header>
      <main
        className={cn(
          'flex flex-1 justify-center px-4 md:px-8',
          wide ? 'py-5 md:py-7' : 'py-8 md:py-12',
        )}
      >
        <div
          className={cn(
            'flex w-full min-w-0 flex-col',
            wide ? 'gap-5' : 'gap-4 md:w-(--shifa-width-140)',
          )}
        >
          {children}
        </div>
      </main>
    </div>
  );
}
