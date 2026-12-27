// «تجهيز العيادة» (slice A-13-03; spec A-13 criteria 20 to 22; drawing `A13Home`): what a new clinic still
// lacks, worked out by the server; it goes by itself once nothing is left. Folding is kept on the device
// for each clinic and member, and for a support session only while the page is open.
import type { HomeKey } from '@shifa/i18n';
import { SetupSteps } from '@shifa/ui';
import { useState } from 'react';
import { listOf } from '../chooser/chooser-text.ts';
import { isSupport } from '../guard.ts';
import type { SessionView } from '../session.ts';
import type { HomeSetup } from './data.ts';
import type { Target } from './go.ts';
import { currencyNames, useHomeText } from './words.ts';

const foldKey = (s: SessionView) => `shifa:home:setup:${s.tenantId ?? ''}:${s.userId}`;

function useFolded(session: SessionView): [boolean, (folded: boolean) => void] {
  const key = isSupport(session) ? null : foldKey(session);
  const [folded, setFolded] = useState(() => {
    if (key === null) return false;
    try {
      return localStorage.getItem(key) === 'folded';
    } catch {
      return false;
    }
  });
  return [
    folded,
    (next) => {
      setFolded(next);
      if (key === null) return;
      try {
        if (next) localStorage.setItem(key, 'folded');
        else localStorage.removeItem(key);
      } catch {
        // The browser refuses its storage: it is folded until the page is left.
      }
    },
  ];
}

const STEPS: readonly {
  key: Exclude<keyof HomeSetup, 'missingRates'>;
  done: HomeKey;
  title: HomeKey;
  to: string;
}[] = [
  { key: 'doctor', done: 'doneDoctor', title: 'stepDoctor', to: '/team' },
  { key: 'hours', done: 'doneHours', title: 'stepHours', to: '/settings/scheduling/hours' },
  {
    key: 'appointmentType',
    done: 'doneType',
    title: 'stepType',
    to: '/settings/scheduling/types',
  },
  { key: 'pricedService', done: 'doneService', title: 'stepService', to: '/billing/services' },
  { key: 'rates', done: 'doneRates', title: 'stepRates', to: '/billing/rates' },
];

export function Setup({
  setup,
  session,
  onOpen,
}: {
  setup: HomeSetup;
  session: SessionView;
  onOpen: (target: Target) => void;
}) {
  const text = useHomeText();
  const [folded, setFolded] = useFolded(session);
  const detail: Record<(typeof STEPS)[number]['key'], string> = {
    doctor: text('stepDoctorText'),
    hours: text('stepHoursText'),
    appointmentType: text('stepTypeText', { first: 20, second: 10 }),
    pricedService: text('stepServiceText'),
    rates: currencyNames(text, setup.missingRates),
  };
  const done = STEPS.filter(({ key }) => setup[key]);
  return (
    <SetupSteps
      title={text('setupTitle')}
      summary={text('setupSummary', { done: done.length, total: STEPS.length })}
      done={
        done.length === 0
          ? undefined
          : text('setupDone', { steps: listOf(done.map((step) => text(step.done))) })
      }
      steps={STEPS.flatMap(({ key, title, to }, i) =>
        setup[key]
          ? []
          : [
              {
                key,
                number: String(i + 1),
                title: text(title),
                ...(detail[key] === '' ? {} : { detail: detail[key] }),
                href: to,
                onOpen: () => {
                  onOpen({ to });
                },
              },
            ],
      )}
      folded={folded}
      onFoldedChange={setFolded}
    />
  );
}
