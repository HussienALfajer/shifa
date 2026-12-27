// «التذكرة والشاشة في هذا الفرع» (slice A-05-15; drawing `A05QueueSettings`; spec A-05 criteria
// 14, 29): the roll's width (80 mm, the most common, or 58 mm) with the real ticket of each, what
// tickets and screens name (the doctor and the room, or the room only, with the privacy reason),
// «حفظ» once something changed, and «طباعة تذكرة تجريبية» (I17, for the OD-39 printer gate): a
// sample ticket with no patient, printed at the width chosen through the board's print sheet.

import { Button, Callout, Radio, RadioGroup } from '@shifa/ui';
import { useState } from 'react';
import { useUnsaved } from '../../branch-change/unsaved.ts';
import type { QueueTicket } from '../data.ts';
import { TicketView } from '../ticket-view.tsx';
import type { QueueSettings, TicketLabel, TicketWidth } from './setup-data.ts';
import { useSetupText } from './text.ts';

const WIDTHS: readonly TicketWidth[] = ['80', '58'];
const LABELS: readonly TicketLabel[] = ['doctor_and_room', 'room'];

export interface BranchDraft {
  ticketWidth: TicketWidth;
  ticketLabel: TicketLabel;
}

export interface SamplePlace {
  clinicName: string;
  branchName: string;
  doctorName: string;
  roomName: string;
}

/** A ticket with no patient behind it: number 1, nobody ahead, a link to nothing. */
export function sampleTicket(
  draft: BranchDraft,
  place: SamplePlace,
  words: { sample: string },
): QueueTicket {
  const now = new Date();
  return {
    clinicName: place.clinicName,
    branchName: place.branchName,
    label:
      draft.ticketLabel === 'room'
        ? `${words.sample} · ${place.roomName}`
        : `${words.sample} · ${place.doctorName} · ${place.roomName}`,
    ticketNumber: 1,
    ahead: 0,
    expectedAt: new Date(now.getTime() + 15 * 60_000).toISOString(),
    printedAt: now.toISOString(),
    width: draft.ticketWidth,
    url: `${window.location.origin}/q/sample`,
    provisional: false,
    copy: false,
    optIn: null,
  };
}

export function BranchCard({
  settings,
  place,
  timeZone,
  readOnly,
  busy,
  onSave,
  onPrint,
}: {
  settings: QueueSettings;
  place: SamplePlace;
  timeZone: string;
  readOnly: boolean;
  busy: boolean;
  onSave: (draft: BranchDraft) => void;
  onPrint: (ticket: QueueTicket) => void;
}) {
  const text = useSetupText();
  const [draft, setDraft] = useState<BranchDraft>(settings.branch);
  const dirty =
    draft.ticketWidth !== settings.branch.ticketWidth ||
    draft.ticketLabel !== settings.branch.ticketLabel;
  useUnsaved({ unsaved: () => dirty && !readOnly });
  const words = { sample: text('sampleLabel') };
  const example = (label: TicketLabel) =>
    label === 'room' ? place.roomName : `${place.doctorName} · ${place.roomName}`;
  return (
    <section
      data-testid="queue-settings-branch"
      aria-label={text('branchTitle')}
      className="flex flex-col gap-4 rounded-surface border border-border-default bg-bg-surface p-4"
    >
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="m-0 flex-1 text-heading-sm font-semibold">{text('branchTitle')}</h2>
        {!readOnly && (
          <Button
            variant="secondary"
            size="sm"
            startIcon="printer"
            onClick={() => {
              onPrint(sampleTicket(draft, place, words));
            }}
          >
            {text('testTicket')}
          </Button>
        )}
      </div>
      <RadioGroup
        label={text('widthLabel')}
        orientation="horizontal"
        value={draft.ticketWidth}
        disabled={readOnly}
        onValueChange={(value) => {
          const width = WIDTHS.find((w) => w === value);
          if (width) setDraft((d) => ({ ...d, ticketWidth: width }));
        }}
      >
        {WIDTHS.map((width) => (
          <Radio key={width} value={width}>
            {width === '80' ? text('widthCommon', { width }) : text('width', { width })}
          </Radio>
        ))}
      </RadioGroup>
      <div aria-hidden="true" className="flex flex-wrap items-start gap-6">
        {WIDTHS.map((width) => (
          <div
            key={width}
            className={`flex flex-col items-center gap-2 rounded-control border p-3 ${
              draft.ticketWidth === width ? 'border-border-focus' : 'border-border-default'
            }`}
          >
            <TicketView
              ticket={sampleTicket({ ...draft, ticketWidth: width }, place, words)}
              timeZone={timeZone}
            />
          </div>
        ))}
      </div>
      <RadioGroup
        label={text('labelLabel')}
        value={draft.ticketLabel}
        disabled={readOnly}
        onValueChange={(value) => {
          const label = LABELS.find((l) => l === value);
          if (label) setDraft((d) => ({ ...d, ticketLabel: label }));
        }}
      >
        <Radio
          value="doctor_and_room"
          description={text('labelDoctorHint', { example: example('doctor_and_room') })}
        >
          {text('labelDoctor')}
        </Radio>
        <Radio value="room" description={text('labelRoomHint', { example: example('room') })}>
          {text('labelRoom')}
        </Radio>
      </RadioGroup>
      {!readOnly && dirty && (
        <Button
          variant="primary"
          className="self-start"
          loading={busy}
          onClick={() => {
            onSave(draft);
          }}
        >
          {text('save')}
        </Button>
      )}
      <Callout tone="info">{text('kioskNote')}</Callout>
    </section>
  );
}
