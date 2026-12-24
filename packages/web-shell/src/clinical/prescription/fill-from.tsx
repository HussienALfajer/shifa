// «املأ من» (slice A-08-06; `A08Prescription` states `draft`, `last`; spec A-08 criteria 38, 40, 45):
// the chart's last issued prescription, or one of the doctor's own templates, after the lines that
// are here; or a bundle, which adds its other parts to the visit too (A-08-07).

import type { Schemas } from '@shifa/api-client-ts';
import { Button, Menu, MenuContent, MenuItem, MenuTrigger } from '@shifa/ui';
import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import type { LastPrescription, RxTemplate } from './data.ts';
import { drugsCount, useRxText } from './text.ts';

export function FillFrom({
  last,
  lastDate,
  templates,
  bundle,
  online,
  onLast,
  onTemplate,
}: {
  last: LastPrescription | null;
  /** Of the last one, on the clinic's clock. */
  lastDate: string;
  templates: UseQueryResult<Schemas['MyRxTemplates']>;
  /** «باقة», while the visit is still written. */
  bundle: ReactNode;
  online: boolean;
  onLast: (last: LastPrescription) => void;
  onTemplate: (template: RxTemplate) => void;
}) {
  const text = useRxText();
  const items = templates.data?.items ?? [];
  return (
    <div role="group" aria-label={text('fillFrom')} className="flex flex-wrap items-center gap-2">
      <span aria-hidden="true" className="text-caption text-text-muted">
        {text('fillFrom')}
      </span>
      {last !== null && (
        <Button
          size="sm"
          startIcon="copy"
          disabled={!online}
          onClick={() => {
            onLast(last);
          }}
        >
          {text('fillLast', { date: lastDate })}
        </Button>
      )}
      {items.length > 0 ? (
        <Menu
          onAction={(id) => {
            const chosen = items.find((t) => t.id === id);
            if (chosen) onTemplate(chosen);
          }}
        >
          <MenuTrigger size="sm" icon="file-text" disabled={!online}>
            {text('fillTemplate')}
          </MenuTrigger>
          <MenuContent title={text('fillTemplates')}>
            {items.map((t) => (
              <MenuItem key={t.id} value={t.id} hint={drugsCount(text, t.lines.length)}>
                {t.name}
              </MenuItem>
            ))}
          </MenuContent>
        </Menu>
      ) : (
        // Offline none can be saved: the hint would ask for what is disabled.
        online &&
        templates.isSuccess && (
          <span className="text-caption leading-body text-text-muted">
            {text('fillTemplatesNone')}
          </span>
        )
      )}
      {bundle}
    </div>
  );
}
