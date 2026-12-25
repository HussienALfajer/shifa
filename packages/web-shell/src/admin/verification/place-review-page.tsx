// A branch's place at `/verification/places/$id` on admin web (slice A-11a-03; `A11VerifyOne` states
// `place`, `placeBack`, `placeOk`, approved 2026-12-24; spec A-11a criteria 7, 49, 50): what changed,
// beside the map. Patients see it before it is looked at; one sent back carries a note to the owner.
import { VERIFICATION_RULES } from '@shifa/contracts';
import { Badge, Button, Callout, Card, Textarea } from '@shifa/ui';
import { useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { Nothing, Panel } from '../../clinical/panel.tsx';
import { useShell } from '../../providers.tsx';
import { Failed, Loading } from '../../public-page/frame.tsx';
import { type MapStep, PinMap } from '../../public-page/pin-map.tsx';
import { useVerificationText, type VerificationText, whenWords } from '../../verification/text.ts';
import { AdminFrame } from '../admin-frame.tsx';
import { type PlaceReview, placeKey, useDecision, usePlaceReview } from './data.ts';
import { Missing, type Pair, Pairs, QueueCrumb, UndecidedNote } from './parts.tsx';

const BADGE = {
  waiting: ['info', 'clock', 'placeBadge'],
  checked: ['success', 'check-circle', 'placeBadgeOk'],
  returned: ['warning', 'warning', 'placeBadgeBack'],
} as const satisfies Record<PlaceReview['state'], readonly [string, string, string]>;

const samePin = (a: PlaceReview['after']['pin'], b: PlaceReview['after']['pin']) =>
  a?.lat === b?.lat && a?.lng === b?.lng;

function rowsOf(text: VerificationText, place: PlaceReview): Pair[] {
  const { before, after } = place;
  const words = (label: string, old: string | null | undefined, now: string | null): Pair => ({
    label,
    before: old === now ? null : old,
    value: now ?? text('placeNothing'),
  });
  return [
    words(text('placeAddress'), before?.address, after.address),
    words(text('placeLandmark'), before?.landmark, after.landmark),
    {
      label: text('placePin'),
      value: text(
        after.pin === null
          ? 'placePinNone'
          : before !== null && !samePin(before.pin, after.pin)
            ? 'placePinMoved'
            : 'placePinOn',
      ),
    },
    {
      label: text('placeWho'),
      value: [
        ...(place.changedBy === null ? [] : [place.changedBy]),
        whenWords(text, place.changedAt),
      ].join('، '),
    },
  ];
}

function PlaceMap({ place }: { place: PlaceReview }) {
  const text = useVerificationText();
  const [step, setStep] = useState<MapStep>('loading');
  return (
    <Card className="p-(--shifa-card-padding)">
      {place.after.pin === null ? (
        <Nothing>{text('placePinNone')}</Nothing>
      ) : (
        <PinMap
          branch={place.branch}
          pin={place.after.pin}
          locked
          step={step}
          onStep={setStep}
          onMove={() => undefined}
        />
      )}
    </Card>
  );
}

function Whole({ place }: { place: PlaceReview }) {
  const text = useVerificationText();
  const { shell } = useShell();
  const decision = useDecision<PlaceReview>(placeKey(place.id));
  const [note, setNote] = useState<string | null>(null);
  const [said, setSaid] = useState<'ok' | 'back' | null>(null);
  const answer = async (ok: boolean) => {
    const words = note?.trim() ?? '';
    const expectVersion = place.version;
    const result = await decision.decide([ok, words, expectVersion], (commandId) =>
      shell.api.POST('/platform/places/{id}/check', {
        params: { path: { id: place.id } },
        body: { commandId, expectVersion, ok, ...(ok ? {} : { note: words }) },
      }),
    );
    if (result.kind === 'noAnswer') return;
    setNote(null);
    if (result.kind === 'ok') setSaid(ok ? 'ok' : 'back');
  };
  return (
    <>
      <div role="status" className="contents">
        {said !== null && (
          <Callout tone="success" title={text('placeSaidTitle')}>
            {text(said === 'ok' ? 'placeSaidOk' : 'placeSaidBack')}
          </Callout>
        )}
      </div>
      <UndecidedNote undecided={decision.undecided} />
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-5">
        <div className="flex min-w-0 flex-col gap-5 lg:col-span-2">
          <Panel title={text(place.before === null ? 'placeFirst' : 'placeChanged')}>
            <Pairs rows={rowsOf(text, place)} />
            {place.state === 'returned' && place.note !== null && (
              <p className="m-0 text-data leading-body break-words">
                {text('placeWasBack', { note: place.note })}
              </p>
            )}
            {note !== null && (
              <Textarea
                label={text('placeNote')}
                hint={text('placeNoteHint')}
                value={note}
                maxLength={VERIFICATION_RULES.noteMax}
                disabled={decision.busy}
                onValueChange={setNote}
              />
            )}
          </Panel>
          {place.state === 'waiting' && (
            <div className="flex flex-wrap items-center gap-2">
              {note === null ? (
                <>
                  <Button
                    variant="primary"
                    loading={decision.busy}
                    onClick={() => void answer(true)}
                  >
                    {text('placeOk')}
                  </Button>
                  <Button
                    disabled={decision.busy}
                    onClick={() => {
                      decision.clear();
                      setNote('');
                    }}
                  >
                    {text('placeBack')}
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant="primary"
                    loading={decision.busy}
                    disabled={note.trim() === ''}
                    onClick={() => void answer(false)}
                  >
                    {text('placeSend')}
                  </Button>
                  <Button
                    variant="ghost"
                    disabled={decision.busy}
                    onClick={() => {
                      decision.clear();
                      setNote(null);
                    }}
                  >
                    {text('back')}
                  </Button>
                </>
              )}
            </div>
          )}
        </div>
        <div className="min-w-0 lg:col-span-3">
          <PlaceMap place={place} />
        </div>
      </div>
    </>
  );
}

function One({ id }: { id: string }) {
  const text = useVerificationText();
  const read = usePlaceReview(id);
  const place = read.data;
  if (place === null) return <Missing />;
  if (!place)
    return (
      <AdminFrame title={text('queueTitle')}>
        {read.isError ? <Failed retry={() => void read.refetch()} /> : <Loading />}
      </AdminFrame>
    );
  const [tone, icon, word] = BADGE[place.state];
  return (
    <AdminFrame
      crumbs={[<QueueCrumb key="queue" list="places" />, place.branch]}
      title={place.branch}
      description={[place.clinic, ...(place.city === null ? [] : [place.city])].join(' · ')}
      actions={
        <Badge tone={tone} icon={icon}>
          {text(word)}
        </Badge>
      }
    >
      <Whole place={place} />
    </AdminFrame>
  );
}

export function PlaceReviewPage() {
  const params: Record<string, string | undefined> = useParams({ strict: false });
  const id = params['id'] ?? '';
  return <One key={id} id={id} />;
}
