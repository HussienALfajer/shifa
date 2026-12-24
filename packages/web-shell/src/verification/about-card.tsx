// «صورتك ونصك» (slice A-11a-03; `A11Profile`, approved 2026-12-24; spec A-11a criteria 10, 12, 51): one
// photo and one text for every clinic. The photo is kept as soon as it is chosen, unless it is dark or
// shows more than one face, which is said first; a link or a phone number is said while it is typed.
import { PUBLIC_RULES, publicTextProblem } from '@shifa/contracts';
import { Avatar, Badge, Button, Callout, Textarea } from '@shifa/ui';
import { useEffect, useRef, useState } from 'react';
import { useSignedIn } from '../account/data.ts';
import { Leave } from '../clinical/leave.tsx';
import { Panel } from '../clinical/panel.tsx';
import { useShell } from '../providers.tsx';
import { Confirm } from '../public-page/confirm.tsx';
import { RefusedNote, useChangeable } from '../public-page/frame.tsx';
import { ltr, usePublicPageText } from '../public-page/text.ts';
import { type Profile, publicProfileKey, useOwnWrite } from './data.ts';
import { type Photo, preparePhoto } from './profile-photo.ts';
import { useVerificationText } from './text.ts';

const PICTURES = 'image/jpeg,image/png,image/webp,image/heic,image/heif';
const WRONG = { link: 'bioLink', number: 'bioNumber', too_long: 'bioLong' } as const;

/** What the clinics keep off their pages: the doctor reads which and whom to ask. */
function HiddenNotes({ profile }: { profile: Profile }) {
  const text = useVerificationText();
  return profile.clinics.flatMap(({ clinicId, name, hiddenByClinic: { photo, text: words } }) =>
    photo || words
      ? [
          <Callout
            key={clinicId}
            tone="info"
            icon="eye-slash"
            title={text(
              photo && words ? 'hiddenBothTitle' : photo ? 'hiddenPhotoTitle' : 'hiddenTextTitle',
              { clinic: name },
            )}
          >
            {text('hiddenText')}
          </Callout>,
        ]
      : [],
  );
}

function PhotoHint({
  photo,
  busy,
  onOther,
  onUse,
}: {
  photo: Photo;
  busy: boolean;
  onOther: () => void;
  onUse: () => void;
}) {
  const text = useVerificationText();
  const [src, setSrc] = useState<string>();
  useEffect(() => {
    const url = URL.createObjectURL(photo.blob);
    setSrc(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [photo]);
  const title = photo.dark && photo.crowded ? 'photoBoth' : photo.dark ? 'photoDark' : 'photoFaces';
  return (
    <div
      role="group"
      aria-label={text(title)}
      className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-control border border-status-warning-border bg-status-warning-bg px-4 py-3 text-data leading-body"
    >
      <span className="size-(--shifa-width-14) shrink-0 overflow-hidden rounded-input bg-bg-surface-raised">
        {src !== undefined && <img src={src} alt="" className="size-full object-cover" />}
      </span>
      <span className="flex min-w-(--shifa-width-37-5) flex-1 flex-col gap-1">
        <b className="font-semibold">{text(title)}</b>
        <span className="text-caption leading-body">{text('photoAdvice')}</span>
      </span>
      <span role="status" className="sr-only">
        {`${text(title)} ${text('photoAdvice')}`}
      </span>
      <span className="flex flex-wrap items-center gap-2">
        <Button size="sm" disabled={busy} onClick={onOther}>
          {text('photoOther')}
        </Button>
        <Button size="sm" variant="ghost" loading={busy} onClick={onUse}>
          {text('photoUse')}
        </Button>
      </span>
    </div>
  );
}

type Write = ReturnType<typeof useOwnWrite<Profile>>;

function PhotoField({ profile, name, write }: { profile: Profile; name: string; write: Write }) {
  const text = useVerificationText();
  const { shell } = useShell();
  const changeable = useChangeable();
  const input = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);
  const [doubt, setDoubt] = useState<Photo | null>(null);
  const [wrong, setWrong] = useState(false);
  const [removing, setRemoving] = useState(false);
  const busy = write.busy === 'photo' || reading;

  const keep = async (photo: Photo) => {
    const { size } = photo.blob;
    const result = await write.send('photo', [profile.version, size], (commandId) =>
      shell.api.PUT('/me/public-profile/photo', {
        params: { query: { commandId, expectVersion: profile.version } },
        headers: { 'content-type': 'application/octet-stream' },
        // Typed as a string by the document; the bytes go as they are.
        body: photo.blob as unknown as string,
        bodySerializer: (body) => body as unknown as Blob,
      }),
    );
    if (result.kind === 'ok') setDoubt(null);
    else if (result.kind === 'refused' && result.status === 400) {
      write.clear();
      setDoubt(null);
      setWrong(true);
    }
  };
  const chosen = async (file: File) => {
    write.clear();
    setWrong(false);
    setDoubt(null);
    setReading(true);
    const photo = await preparePhoto(file);
    setReading(false);
    if (photo === null) setWrong(true);
    else if (photo.dark || photo.crowded) setDoubt(photo);
    else await keep(photo);
  };
  const remove = async () => {
    const result = await write.send('remove', [profile.version], (commandId) =>
      shell.api.DELETE('/me/public-profile/photo', {
        params: { query: { commandId, expectVersion: profile.version } },
      }),
    );
    if (result.kind === 'ok') setRemoving(false);
  };
  const choose = () => {
    input.current?.click();
  };
  return (
    <>
      <div className="flex items-center gap-4">
        <Avatar name={name} src={profile.photo ?? undefined} size="lg" />
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              loading={busy && doubt === null}
              disabled={!changeable || write.busy !== null}
              onClick={choose}
            >
              {text(profile.photo === null ? 'photoAdd' : 'photoChange')}
            </Button>
            {profile.photo !== null && (
              <Button
                size="sm"
                variant="ghost"
                disabled={!changeable || write.busy !== null || reading}
                onClick={() => {
                  write.clear();
                  setRemoving(true);
                }}
              >
                {text('photoRemove')}
              </Button>
            )}
          </div>
          <span className="text-caption leading-body text-text-muted">{text('photoHint')}</span>
        </div>
      </div>
      <input
        ref={input}
        type="file"
        hidden
        tabIndex={-1}
        aria-label={text('photoAdd')}
        accept={PICTURES}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void chosen(file);
        }}
      />
      {wrong && (
        <Callout tone="danger">
          {text('photoWrong', { jpeg: ltr('JPEG'), png: ltr('PNG') })}
        </Callout>
      )}
      {doubt && (
        <PhotoHint photo={doubt} busy={busy} onOther={choose} onUse={() => void keep(doubt)} />
      )}
      {removing && (
        <Confirm
          title={text('photoRemoveTitle')}
          action={text('photoRemoveGo')}
          danger
          busy={write.busy !== null}
          refused={write.refused}
          onGo={() => void remove()}
          onClose={() => {
            write.clear();
            setRemoving(false);
          }}
        >
          <p className="m-0">{text('photoRemoveText')}</p>
        </Confirm>
      )}
      {!removing && <RefusedNote why={write.refused} />}
    </>
  );
}

export function AboutCard({
  profile,
  name,
  typed,
  onTyped,
}: {
  profile: Profile;
  name: string;
  /** The text as it is typed; the preview reads it too. */
  typed: string;
  onTyped: (text: string) => void;
}) {
  const text = useVerificationText();
  const page = usePublicPageText();
  const { shell } = useShell();
  const userId = useSignedIn()?.userId ?? '';
  const changeable = useChangeable();
  const photo = useOwnWrite<Profile>(publicProfileKey(userId));
  const words = useOwnWrite<Profile>(publicProfileKey(userId));
  const [saved, setSaved] = useState(false);
  const value = typed.trim();
  const dirty = value !== (profile.text ?? '');
  const problem = value === '' ? null : publicTextProblem(typed);
  const save = async () => {
    const next = value === '' ? null : value;
    const result = await words.send('text', [profile.version, next], (commandId) =>
      shell.api.PUT('/me/public-profile/text', {
        body: { commandId, expectVersion: profile.version, text: next },
      }),
    );
    if (result.kind === 'ok') setSaved(true);
  };
  return (
    <Panel title={text('aboutTitle')} caption={text('aboutText')} data-testid="profile-about">
      <Leave dirty={dirty && words.busy === null} />
      <HiddenNotes profile={profile} />
      <PhotoField profile={profile} name={name} write={photo} />
      <Textarea
        label={text('bio')}
        value={typed}
        maxLength={PUBLIC_RULES.textMax}
        hint={text('bioHint')}
        disabled={!changeable || words.busy !== null}
        error={problem === null ? undefined : text(WRONG[problem], { max: PUBLIC_RULES.textMax })}
        onValueChange={(next) => {
          setSaved(false);
          words.clear();
          onTyped(next);
        }}
      />
      <RefusedNote why={words.refused} />
      <div className="flex flex-wrap items-center gap-3 border-t border-border-default pt-3">
        <Button
          variant="primary"
          loading={words.busy !== null}
          disabled={!changeable || !dirty || problem !== null}
          onClick={() => void save()}
        >
          {page('save')}
        </Button>
        <span role="status">
          {saved && !dirty && (
            <Badge tone="success" icon="check-circle">
              {text(
                profile.clinics.some((c) => c.listing.listed) ? 'profileSaved' : 'profileSavedOnly',
              )}
            </Badge>
          )}
        </span>
      </div>
    </Panel>
  );
}
