// What patients see of a branch, at `/branches/$id/place` (slice A-11a-03; `A11Pin`, approved
// 2026-12-24; spec A-11a criteria 11, 49, 50): its address, a landmark near it, the phone shown and its
// place on the map, with what the platform found of it. For the owner; a changed place shows at once
// and is looked at within days.
import { PUBLIC_RULES, publicTextProblem } from '@shifa/contracts';
import type { Point } from '@shifa/map/points';
import { Badge, Button, Callout, Input } from '@shifa/ui';
import { Link, useParams } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import { isOwner, useSignedIn } from '../account/data.ts';
import { phoneRefused } from '../admin/phone.ts';
import { useBranchesChanged } from '../branches/branches-page.tsx';
import { useClinicFacts } from '../clinic-facts.ts';
import { clinicalResult } from '../clinical/data.ts';
import { Leave } from '../clinical/leave.tsx';
import { Panel } from '../clinical/panel.tsx';
import { nationalPhone } from '../patients/format.ts';
import { useShell } from '../providers.tsx';
import { type Branch, useBranchList } from '../team/data.ts';
import { type Refused, refusedOf } from './data.ts';
import { Denied, Failed, Loading, PublicFrame, RefusedNote, useChangeable } from './frame.tsx';
import { type MapStep, PinMap } from './pin-map.tsx';
import { usePublicPageText } from './text.ts';

const CHECK = {
  waiting: ['info', 'clock', 'placeWaiting'],
  checked: ['success', 'check-circle', 'placeChecked'],
  returned: ['warning', 'warning', 'placeReturned'],
} as const;
const LANDMARK = {
  link: 'placeLandmarkLink',
  number: 'placeLandmarkNumber',
  too_long: 'placeLandmarkLong',
} as const;

const samePin = (a: Point | null, b: Point | null) => a?.lat === b?.lat && a?.lng === b?.lng;
const valueOf = (typed: string) => (typed.trim() === '' ? null : typed.trim());
const shownPhone = (branch: Branch) =>
  branch.publicPhone === null ? '' : nationalPhone(branch.publicPhone);
/** A place this far off is a street, not an entrance. */
const ROUGH_METRES = 60;

type Here = 'busy' | 'denied' | 'failed' | 'rough' | null;

/** «أنا في الفرع الآن»: the browser's own question, asked only on the press. */
function HereButton({
  locked,
  onHere,
  onSaid,
  busy,
}: {
  locked: boolean;
  busy: boolean;
  onHere: (at: Point) => void;
  onSaid: (said: Here) => void;
}) {
  const text = usePublicPageText();
  return (
    <Button
      variant="secondary"
      loading={busy}
      disabled={locked}
      onClick={() => {
        // Absent on a page that is not served safely.
        const place = navigator.geolocation as Geolocation | undefined;
        if (place === undefined) {
          onSaid('failed');
          return;
        }
        onSaid('busy');
        place.getCurrentPosition(
          ({ coords }) => {
            onHere({
              lat: Math.round(coords.latitude * 1e6) / 1e6,
              lng: Math.round(coords.longitude * 1e6) / 1e6,
            });
            onSaid(coords.accuracy > ROUGH_METRES ? 'rough' : null);
          },
          ({ code }) => {
            onSaid(code === 1 ? 'denied' : 'failed');
          },
          { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 },
        );
      }}
    >
      {text(busy ? 'placeHereBusy' : 'placeHere')}
    </Button>
  );
}

const SAID = {
  denied: 'placeHereDenied',
  failed: 'placeHereFailed',
  rough: 'placeHereRough',
} as const;

function PlaceForm({
  branch,
  note,
  onSaved,
  onStale,
}: {
  branch: Branch;
  /** What the last save came to. */
  note: 'saved' | 'stale' | undefined;
  onSaved: () => Promise<void>;
  onStale: () => Promise<void>;
}) {
  const text = usePublicPageText();
  const { shell } = useShell();
  const locked = !useChangeable();
  const [address, setAddress] = useState(branch.address ?? '');
  const [landmark, setLandmark] = useState(branch.landmark ?? '');
  const [phone, setPhone] = useState(shownPhone(branch));
  const [pin, setPin] = useState<Point | null>(branch.pin);
  const [step, setStep] = useState<MapStep>('loading');
  const [here, setHere] = useState<Here>(null);
  const [badPhone, setBadPhone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<Refused | null>(null);

  const changes = {
    ...(valueOf(address) === branch.address ? {} : { address: valueOf(address) }),
    ...(valueOf(landmark) === branch.landmark ? {} : { landmark: valueOf(landmark) }),
    ...(phone.trim() === shownPhone(branch) ? {} : { publicPhone: valueOf(phone) }),
    ...(samePin(pin, branch.pin) ? {} : { pin }),
  };
  const dirty = Object.keys(changes).length > 0;
  const badWords =
    landmark.trim() === '' ? null : publicTextProblem(landmark, PUBLIC_RULES.landmarkMax);
  const check = branch.placeCheck;

  const save = async () => {
    setBusy(true);
    setRefused(null);
    const result = await clinicalResult(() =>
      shell.api.PATCH('/branches/{id}', {
        params: { path: { id: branch.id } },
        body: { ...changes, expectedUpdatedAt: branch.updatedAt },
      }),
    );
    if (result.kind === 'ok') await onSaved();
    else if (
      result.kind === 'refused' &&
      phoneRefused({ error: result.error }, 'body.publicPhone')
    ) {
      setBadPhone(true);
    } else {
      const why = refusedOf(result);
      // Said by the page: the form starts again from what the other one saved.
      if (why === 'stale') await onStale();
      else setRefused(why);
    }
    setBusy(false);
  };

  const badge = !samePin(pin, branch.pin)
    ? (['info', 'clock', 'placeUnsaved'] as const)
    : check === null
      ? null
      : CHECK[check.state];
  return (
    <>
      <Leave dirty={dirty} />
      {note === 'saved' && !dirty && (
        <Callout tone="success" icon="check-circle" title={text('placeSavedTitle')}>
          {text('placeSavedText')}
        </Callout>
      )}
      {check?.state === 'returned' && (
        <Callout tone="warning" title={text('placeReturnedTitle')}>
          {check.note === null
            ? text('placeReturnedPlain')
            : text('placeReturnedText', { note: check.note })}
        </Callout>
      )}
      <RefusedNote why={refused ?? (note === 'stale' && !dirty ? 'stale' : null)} />
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        <Panel title={text('placeAddressTitle')}>
          <Input
            label={text('placeAddress')}
            value={address}
            onValueChange={setAddress}
            maxLength={300}
            disabled={locked}
          />
          <Input
            label={text('placeLandmark')}
            value={landmark}
            onValueChange={setLandmark}
            hint={text('placeLandmarkHint')}
            error={
              badWords === null
                ? undefined
                : text(LANDMARK[badWords], { max: PUBLIC_RULES.landmarkMax })
            }
            disabled={locked}
          />
          <Input
            type="tel"
            inputMode="tel"
            dir="ltr"
            startIcon="phone"
            label={text('placePhone')}
            value={phone}
            onValueChange={(next) => {
              setBadPhone(false);
              setPhone(next);
            }}
            maxLength={32}
            error={badPhone ? text('placePhoneError') : undefined}
            disabled={locked}
          />
        </Panel>
        <Panel
          title={text('placeMapTitle')}
          caption={text(pin === null ? 'placeNoPin' : 'placeHasPin')}
          action={
            badge !== null &&
            (pin !== null || branch.pin !== null) && (
              <Badge tone={badge[0]} icon={badge[1]}>
                {text(badge[2])}
              </Badge>
            )
          }
        >
          <PinMap
            branch={branch.name}
            pin={pin}
            locked={locked}
            step={step}
            onStep={setStep}
            onMove={(to) => {
              setHere(null);
              setPin(to);
            }}
          />
          {step !== 'failed' && (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <HereButton
                  locked={locked}
                  busy={here === 'busy'}
                  onHere={setPin}
                  onSaid={setHere}
                />
                {pin !== null && (
                  <Button
                    variant="ghost"
                    disabled={locked}
                    onClick={() => {
                      setHere(null);
                      setPin(null);
                    }}
                  >
                    {text('placeRemove')}
                  </Button>
                )}
              </div>
              <p className="m-0 text-caption leading-body text-text-muted">{text('placeKeys')}</p>
              {here !== null && here !== 'busy' && (
                <p role="status" className="m-0 text-data leading-body">
                  {text(SAID[here])}
                </p>
              )}
            </>
          )}
        </Panel>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="primary"
          loading={busy}
          disabled={locked || !dirty || badWords !== null || badPhone}
          onClick={() => void save()}
        >
          {text('save')}
        </Button>
        {dirty && (
          <span className="text-caption leading-body text-text-muted">{text('unsaved')}</span>
        )}
      </div>
    </>
  );
}

export function BranchPlacePage() {
  const text = usePublicPageText();
  const session = useSignedIn();
  const { id }: Record<string, string | undefined> = useParams({ strict: false });
  const clinic = useClinicFacts(session);
  const tenantId = session?.tenantId ?? '';
  const allowed = isOwner(session);
  const read = useBranchList(tenantId, allowed);
  const changed = useBranchesChanged(tenantId, session?.userId ?? '');
  // Another branch's page is another page.
  const [last, setLast] = useState<{ id: string; note: 'saved' | 'stale' } | null>(null);
  const note = last?.id === id ? last?.note : undefined;
  if (!session) return null;
  const branch = read.data?.active.find((b) => b.id === id);
  let body: ReactNode;
  if (!allowed) body = <Denied title={text('placeDeniedTitle')}>{text('placeDeniedText')}</Denied>;
  else if (branch)
    body = (
      <PlaceForm
        // A branch saved since, here or elsewhere, starts the form from what is kept.
        key={`${branch.id}:${branch.updatedAt}`}
        branch={branch}
        note={note}
        onSaved={async () => {
          setLast({ id: branch.id, note: 'saved' });
          await changed();
        }}
        onStale={async () => {
          setLast({ id: branch.id, note: 'stale' });
          await changed();
        }}
      />
    );
  else if (read.data)
    body = <Denied title={text('placeGoneTitle')}>{text('placeGoneText')}</Denied>;
  else if (read.isError) body = <Failed retry={() => void read.refetch()} />;
  else body = <Loading />;
  return (
    <PublicFrame
      place={clinic.solo ? 'settings' : 'branches'}
      from={
        // A clinic of one branch has no branches page: its card is in the settings.
        clinic.solo ? (
          <Link key="from" to="/settings">
            {text('settings')}
          </Link>
        ) : (
          <Link key="from" to="/branches">
            {text('placeBranches')}
          </Link>
        )
      }
      title={branch?.name ?? text('placeOpen')}
      text={text('placeText')}
      allowed={allowed}
    >
      {body}
    </PublicFrame>
  );
}
