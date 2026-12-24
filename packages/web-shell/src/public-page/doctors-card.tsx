// «الأطباء على الصفحة» (slice A-11a-03; `A11PublicPage`, approved 2026-12-24; spec A-11a criteria 8, 10,
// 44): each doctor of the clinic, whether patients see them and why not, the price beside them, and
// what the clinic hides of their photo and text.
import {
  Avatar,
  Badge,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  Select,
} from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useBillingText } from '../billing/text.ts';
import { Nothing, Panel } from '../clinical/panel.tsx';
import { useShell } from '../providers.tsx';
import { CheckList, isReady, listingRows, TEXT_LINK, whyNot } from './check-list.tsx';
import { Confirm } from './confirm.tsx';
import type { PageWrite, PublicPage, PublicPageDoctor } from './data.ts';
import {
  feeWords,
  joined,
  type PublicPageText,
  specialtyWord,
  titled,
  usePublicPageText,
} from './text.ts';

const AT_CLINIC = 'at_clinic';

const under = (text: PublicPageText, doctor: PublicPageDoctor): string =>
  [
    ...(doctor.specialty === null ? [] : [specialtyWord(text, doctor.specialty)]),
    ...(doctor.branches.length === 0
      ? []
      : [
          joined(
            text,
            doctor.branches.map((b) => b.name),
          ),
        ]),
  ].join(' · ');

function WhyDialog({ doctor, onClose }: { doctor: PublicPageDoctor; onClose: () => void }) {
  const text = usePublicPageText();
  const name = titled(text, doctor.name);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={text('whyOf', { doctor: name })}
        description={under(text, doctor) || undefined}
        closeLabel={text('close')}
      >
        <CheckList rows={listingRows(text, doctor.listing)} />
        <DialogActions>
          <DialogClose>{text('done')}</DialogClose>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}

function HideDialog({
  page,
  doctor,
  write,
  onClose,
}: {
  page: PublicPage;
  doctor: PublicPageDoctor;
  write: PageWrite;
  onClose: () => void;
}) {
  const text = usePublicPageText();
  const { shell } = useShell();
  const [photo, setPhoto] = useState(doctor.hidden.photo);
  const [words, setWords] = useState(doctor.hidden.text);
  const save = async () => {
    const result = await write.send(
      `hide:${doctor.memberId}`,
      [page.version, photo, words],
      (commandId) =>
        shell.api.PUT('/public-page/doctors/{memberId}/hidden', {
          params: { path: { memberId: doctor.memberId } },
          body: { commandId, expectVersion: page.version, photo, text: words },
        }),
    );
    if (result.kind === 'ok') onClose();
  };
  return (
    <Confirm
      title={text('hideTitle')}
      about={titled(text, doctor.name)}
      action={text('hideSave')}
      busy={write.busy !== null}
      refused={write.refused}
      onGo={() => void save()}
      onClose={() => {
        write.clear();
        onClose();
      }}
    >
      <Checkbox
        checked={photo}
        onCheckedChange={setPhoto}
        description={doctor.hasPhoto ? undefined : text('hideNoPhoto')}
      >
        {text('hidePhoto')}
      </Checkbox>
      {/* What is hidden is read before it is chosen. */}
      <Checkbox
        checked={words}
        onCheckedChange={setWords}
        description={doctor.text === null ? text('hideNoText') : `«${doctor.text}»`}
      >
        {text('hideText')}
      </Checkbox>
      <p className="m-0 text-caption leading-body text-text-muted">{text('hideNote')}</p>
    </Confirm>
  );
}

function FeeSelect({
  page,
  doctor,
  write,
  locked,
}: {
  page: PublicPage;
  doctor: PublicPageDoctor;
  write: PageWrite;
  locked: boolean;
}) {
  const text = usePublicPageText();
  const billing = useBillingText();
  const { shell } = useShell();
  const [asked, setAsked] = useState<string | null>(null);
  const symbols = { SYP: billing('symbolSYP'), TRY: billing('symbolTRY') };
  const name = `fee:${doctor.memberId}`;
  const saving = write.busy === name;
  const choose = async (value: string | null) => {
    if (value === null || value === (doctor.fee.serviceId ?? AT_CLINIC)) return;
    const serviceId = value === AT_CLINIC ? null : value;
    setAsked(value);
    await write.send(name, [page.version, serviceId], (commandId) =>
      shell.api.PUT('/public-page/doctors/{memberId}/fee', {
        params: { path: { memberId: doctor.memberId } },
        body: { commandId, expectVersion: page.version, serviceId },
      }),
    );
    setAsked(null);
  };
  return (
    <Select
      label={text('feeLabel')}
      items={[
        ...page.services.map((s) => ({ value: s.id, label: feeWords(text, s, symbols) })),
        { value: AT_CLINIC, label: text('feeAtClinic') },
      ]}
      value={
        (saving ? asked : null) ?? (doctor.fee.fell ? null : doctor.fee.serviceId) ?? AT_CLINIC
      }
      onValueChange={(value) => void choose(value)}
      hint={
        doctor.fee.fell
          ? text('feeFell')
          : doctor.fee.serviceId !== null && doctor.fee.shown.kind === 'at_clinic'
            ? text('feeDiffers')
            : undefined
      }
      disabled={locked || write.busy !== null}
    />
  );
}

function hiddenWord(text: PublicPageText, { photo, text: words }: PublicPageDoctor['hidden']) {
  if (photo && words) return text('hiddenBoth');
  if (photo) return text('hiddenPhoto');
  return words ? text('hiddenText') : null;
}

function DoctorRow(props: {
  page: PublicPage;
  doctor: PublicPageDoctor;
  write: PageWrite;
  locked: boolean;
}) {
  const { page, doctor, write, locked } = props;
  const text = usePublicPageText();
  const [open, setOpen] = useState<'why' | 'hide' | null>(null);
  const { listing } = doctor;
  const ready = isReady(listing);
  const seen = listing.listed || ready;
  const name = titled(text, doctor.name);
  const failing = listing.checks.find((c) => !c.ok);
  const hidden = hiddenWord(text, doctor.hidden);
  const about = under(text, doctor);
  return (
    <li
      data-testid="page-doctor"
      className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4 first:pt-0 last:pb-0"
    >
      <span className="flex min-w-0 flex-1 basis-(--shifa-width-60) items-center gap-3">
        <Avatar name={name} size="md" />
        <span className="flex min-w-0 flex-col items-start gap-1 text-data leading-body">
          <span className="font-semibold">{name}</span>
          <Badge tone={seen ? 'success' : 'neutral'} icon={seen ? 'check-circle' : 'minus'}>
            {text(
              !seen
                ? 'doctorNotListed'
                : page.state === 'published' && listing.listed
                  ? 'doctorListed'
                  : 'doctorReady',
            )}
          </Badge>
          {about !== '' && (
            <span className="text-caption leading-body text-text-muted">{about}</span>
          )}
          {hidden !== null && (
            <span className="text-caption leading-body text-text-muted">{hidden}</span>
          )}
        </span>
      </span>
      <span className="min-w-0 flex-1 basis-(--shifa-width-60)">
        {seen ? (
          <FeeSelect page={page} doctor={doctor} write={write} locked={locked} />
        ) : (
          failing && (
            <span className="text-caption leading-body text-text-muted">
              {whyNot(text, failing)}
            </span>
          )
        )}
      </span>
      {seen ? (
        <Button
          variant="ghost"
          size="sm"
          disabled={locked || write.busy !== null}
          aria-label={text('hideOpenOf', { doctor: name })}
          onClick={() => {
            write.clear();
            setOpen('hide');
          }}
        >
          {text('hideOpen')}
        </Button>
      ) : (
        <Button
          variant="ghost"
          size="sm"
          aria-label={text('whyOf', { doctor: name })}
          onClick={() => {
            setOpen('why');
          }}
        >
          {text('whyOpen')}
        </Button>
      )}
      {open === 'why' && (
        <WhyDialog
          doctor={doctor}
          onClose={() => {
            setOpen(null);
          }}
        />
      )}
      {open === 'hide' && (
        <HideDialog
          page={page}
          doctor={doctor}
          write={write}
          onClose={() => {
            setOpen(null);
          }}
        />
      )}
    </li>
  );
}

export function DoctorsCard(props: { page: PublicPage; write: PageWrite; locked: boolean }) {
  const text = usePublicPageText();
  const { doctors } = props.page;
  return (
    <Panel title={text('doctorsTitle')} caption={text('doctorsText')}>
      {doctors.length === 0 ? (
        <>
          <Nothing>{text('doctorsNone')}</Nothing>
          <Link to="/team" className={TEXT_LINK}>
            {text('openTeam')}
          </Link>
        </>
      ) : (
        <ul className="m-0 flex list-none flex-col divide-y divide-border-default p-0">
          {doctors.map((doctor) => (
            <DoctorRow key={doctor.memberId} {...props} doctor={doctor} />
          ))}
        </ul>
      )}
    </Panel>
  );
}
