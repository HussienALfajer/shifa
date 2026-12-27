// The header switcher (slice A-01-08 checkpoint 2), as the owner approved it on 2026-11-24
// ("Shifa Screens · Clinic web", page "A-01-08 Team batch", prototype `Team08`, sheet
// `MenuGroupsSheet`; A-01b criterion 11). The button names the clinic and the branch (the clinic
// alone on a phone); the menu lists the person's clinics (role, scope, last activity; a suspended
// one disabled with the reason), the branches of the current clinic («كل الفروع» first for a
// tenant-wide role) and, for information, the invitations waiting on their link (improvement g).
// A clinic where the person holds roles in two or more branches and none tenant-wide asks for
// the branch inside the menu. Choosing calls POST /me/switch (use-clinic-switch.ts): the menu stays
// open with a spinner on the row until the server answers, then the session is re-read, the router
// drops the previous clinic's cache and goes home, or draws the same page for the new branch
// (A-13-04, which also asks first when something typed would be lost), and a toast says «أنت الآن في …» (improvement
// c). A refusal is a Callout inside the menu. On a phone the same rows rise in a bottom sheet. One
// clinic with one branch and no invitation: no switcher, the clinic named as text.
//
// A menu may hold only items (axe): the drawn Callout is hidden from screen readers and the same
// words are announced from a live region outside the menu (owner, 2026-11-24, as for the sheet's
// header).
import type { CommonKey } from '@shifa/i18n';
import {
  Callout,
  Menu,
  MenuContent,
  MenuGroup,
  MenuItem,
  MenuNote,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
  useToast,
} from '@shifa/ui';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { type MyClinic, useMyClinics } from '../account/data.ts';
import { useIsPhone } from '../auth/media.ts';
import { AskSwitch } from '../branch-change/ask-switch.tsx';
import { wouldLose } from '../branch-change/unsaved.ts';
import { exportsOnly } from '../chooser/chooser-cards.tsx';
import { lastActive, listOf, ROLE_TEXT } from '../chooser/chooser-text.ts';
import { type SwitchProblem, useClinicSwitch } from '../chooser/use-clinic-switch.ts';
import { useExportText } from '../clinic-export/text.ts';
import type { SessionView } from '../session.ts';
import { useText } from '../text.ts';
import { useBranchName, useNowIn } from './now-in.tsx';

/** The radio value of «كل الفروع» (no branch chosen, a tenant-wide role). */
const ALL = 'all';

export const PROBLEM: Record<
  SwitchProblem,
  { tone: 'warning' | 'danger'; title: CommonKey; body: CommonKey }
> = {
  suspended: { tone: 'warning', title: 'switchSuspendedTitle', body: 'switchSuspendedText' },
  notHeld: { tone: 'warning', title: 'switchBranchNotHeldTitle', body: 'switchBranchNotHeldText' },
  archived: {
    tone: 'warning',
    title: 'switchBranchArchivedTitle',
    body: 'switchBranchArchivedText',
  },
  gone: { tone: 'warning', title: 'switchGoneTitle', body: 'switchGoneText' },
  refused: { tone: 'warning', title: 'switchRefusedTitle', body: 'switchRefusedText' },
  unsaved: { tone: 'warning', title: 'switchUnsavedTitle', body: 'switchUnsavedText' },
  network: { tone: 'danger', title: 'switchNetworkTitle', body: 'switchNetworkText' },
  unknown: { tone: 'danger', title: 'switchNetworkTitle', body: 'switchUnknownText' },
  server: { tone: 'danger', title: 'serverErrorTitle', body: 'serverErrorText' },
};

/** The switch drew the page afresh: the button that was pressed is there again, and has the focus. */
let refocus = false;
export const focusSwitcher = (): void => {
  refocus = true;
};

interface Asked {
  tenantId: string;
  branchId: string | null;
  value: string;
  /** Where it goes, by name. */
  to: string;
}

/** Roles in two or more branches and none tenant-wide: the branch step. */
const needsBranch = (c: MyClinic) => !exportsOnly(c) && !c.tenantWide && c.branches.length > 1;

/** The branches offered for the current clinic: none for a solo clinic. */
function branchOptions(c: MyClinic): { id: string; name: string | null }[] {
  if (c.solo) return [];
  const branches = c.branches.map((b) => ({ id: b.id, name: b.name }));
  return c.tenantWide ? [{ id: ALL, name: null }, ...branches] : branches;
}

export function ClinicSwitcher({ session }: { session: SessionView }) {
  const text = useText();
  const exportText = useExportText();
  const phone = useIsPhone();
  const nowIn = useNowIn();
  const toast = useToast();
  const branchName = useBranchName();
  const navigate = useNavigate();
  const clinics = useMyClinics(session);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<string | null>(null);
  const [choosing, setChoosing] = useState<string | null>(null);
  const [now] = useState(() => Date.now());
  /** The switch that would lose what is typed on the page (A-13 criterion 12). */
  const [asked, setAsked] = useState<Asked | null>(null);
  const [settling, setSettling] = useState(false);
  const checking = useRef(false);
  const button = useRef<HTMLSpanElement>(null);
  const list = clinics.data?.clinics ?? [];
  // One that ran out waits for nobody (the chooser says to ask for a new one).
  const invitations = (clinics.data?.invitations ?? []).filter((i) => !i.expired);
  const here = list.find((c) => c.tenantId === session.tenantId);

  const flow = useClinicSwitch({
    reload: () => void clinics.refetch(),
    askBranch: setStep,
    backToClinics: () => {
      setStep(null);
    },
    stays: true,
    onSwitched: (tenantId, branchId) => {
      refocus = true;
      setOpen(false);
      const to = list.find((c) => c.tenantId === tenantId);
      if (to) nowIn(to, branchId, tenantId === session.tenantId);
    },
  });

  // The menu may be closed before the server answers, and what it says still holds.
  const unknown = flow.problem === 'unknown';
  useEffect(() => {
    if (unknown)
      toast.show({
        type: 'warning',
        title: text('switchNetworkTitle'),
        description: text('switchUnknownText'),
      });
  }, [unknown, toast, text]);

  const ready = here !== undefined;
  useEffect(() => {
    if (!ready || !refocus) return;
    refocus = false;
    button.current?.querySelector('button')?.focus();
  }, [ready]);

  if (!here) return null;
  const options = branchOptions(here);
  const current = branchName(here, session.branchId);
  if (list.length < 2 && options.length < 2 && invitations.length === 0) {
    return <span className="min-w-0 truncate text-data font-medium">{here.name}</span>;
  }

  // A suspended clinic its owner may still export opens that page alone (A-12-06).
  const isOff = (c: MyClinic) =>
    (!c.selectable && !exportsOnly(c)) || flow.suspended.has(c.tenantId);
  const roles = (c: MyClinic) => listOf(c.roles.map((r) => text(ROLE_TEXT[r])));
  const describe = (c: MyClinic) => {
    if (exportsOnly(c)) return exportText('chooserExport');
    const scope = c.solo
      ? []
      : c.tenantWide
        ? [text('switcherAllBranches')]
        : c.branches.length > 1
          ? [text('switcherBranchCount', { count: c.branches.length })]
          : c.branches.map((b) => b.name);
    const seen = c.lastActiveAt === null ? [] : [lastActive(Date.parse(c.lastActiveAt), now)];
    return [roles(c), ...scope, ...seen.map((p) => text(p.key, p.values))].join(' · ');
  };
  const send = ({ tenantId, branchId, value }: Asked) => {
    setChoosing(value);
    flow.choose(tenantId, branchId);
  };
  const choose = async (choice: Asked) => {
    if (checking.current) return;
    checking.current = true;
    setChoosing(choice.value);
    setSettling(true);
    try {
      if (await wouldLose({ clinic: choice.tenantId !== here.tenantId })) {
        setOpen(false);
        setAsked(choice);
        return;
      }
      send(choice);
    } finally {
      checking.current = false;
      setSettling(false);
    }
  };
  const pickClinic = (tenantId: string) => {
    if (flow.busy || tenantId === here.tenantId) return;
    const c = list.find((x) => x.tenantId === tenantId);
    if (!c || isOff(c)) return;
    flow.clear();
    if (needsBranch(c)) {
      setStep(tenantId);
      return;
    }
    void choose({ tenantId, branchId: null, value: tenantId, to: c.name });
  };
  const pickBranch = (value: string) => {
    if (flow.busy || value === (session.branchId ?? ALL)) return;
    const branchId = value === ALL ? null : value;
    void choose({ tenantId: here.tenantId, branchId, value, to: branchName(here, branchId) });
  };
  const stepClinic = step === null ? undefined : list.find((c) => c.tenantId === step);
  const busy = (value: string) => (flow.busy || settling) && choosing === value;
  const problem = flow.problem === undefined ? undefined : PROBLEM[flow.problem];
  const label = current === '' ? here.name : `${here.name} · ${current}`;
  const place = current === '' ? here.name : `${here.name}، ${current}`;

  return (
    <>
      <Menu
        presentation={phone ? 'sheet' : 'popover'}
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (next) {
            setStep(null);
            flow.clear();
          }
        }}
        onAction={(value) => {
          if (value === 'back') {
            setStep(null);
            flow.clear();
          }
          if (value === 'invitations') void navigate({ to: '/choose' });
        }}
      >
        <span ref={button} className="contents">
          <MenuTrigger
            variant="ghost"
            className={phone ? 'min-w-0 px-2' : 'min-w-0'}
            size={phone ? 'sm' : 'md'}
            aria-label={text('switcherLabel', { place })}
            data-testid="clinic-switcher"
          >
            {/* A phone has room for one name: the branch, which is what changes (drawing `A13Branch`), or the
                clinic for who works in several: every clinic has a «الفرع الرئيسي». */}
            <span className="block truncate">
              {phone && current !== '' && list.length === 1 ? current : phone ? here.name : label}
            </span>
          </MenuTrigger>
        </span>
        <MenuContent title={text('switcherTitle')} closeLabel={text('switcherClose')}>
          {problem && (
            <div aria-hidden="true" className="p-1">
              <Callout
                tone={problem.tone}
                {...(flow.problem === 'network' || flow.problem === 'unknown'
                  ? { icon: 'wifi-slash' as const }
                  : {})}
                title={text(problem.title)}
              >
                {text(problem.body)}
              </Callout>
            </div>
          )}
          {stepClinic ? (
            <>
              <MenuItem value="back" icon="arrow-back" closeOnSelect={false}>
                {text('switcherBack')}
              </MenuItem>
              <p className="m-0 px-3 pb-1 text-data leading-body text-text-muted">
                {text('switcherStepText')}
              </p>
              <MenuRadioGroup
                label={text('switcherBranchesYours', { clinic: stepClinic.name })}
                value={null}
                onValueChange={(value) => {
                  if (flow.busy) return;
                  const to = `${stepClinic.name} · ${branchName(stepClinic, value)}`;
                  void choose({ tenantId: stepClinic.tenantId, branchId: value, value, to });
                }}
              >
                {stepClinic.branches
                  .filter((b) => !flow.gone.has(b.id))
                  .map((b) => (
                    <MenuRadioItem
                      key={b.id}
                      value={b.id}
                      icon="buildings"
                      busy={busy(b.id)}
                      busyLabel={text('switcherBusy')}
                      checkedLabel={text('switcherCurrent')}
                    >
                      {b.name}
                    </MenuRadioItem>
                  ))}
              </MenuRadioGroup>
            </>
          ) : (
            <>
              <MenuRadioGroup
                label={text('switcherClinics')}
                value={here.tenantId}
                onValueChange={pickClinic}
              >
                {list.map((c) => {
                  const off = isOff(c);
                  return (
                    <MenuRadioItem
                      key={c.tenantId}
                      value={c.tenantId}
                      avatar={c.name}
                      description={off ? text('switcherSuspendedLine') : describe(c)}
                      {...(off || exportsOnly(c) ? { badge: text('chooserSuspended') } : {})}
                      {...(off ? { disabled: true } : {})}
                      busy={busy(c.tenantId)}
                      busyLabel={text('switcherBusy')}
                      checkedLabel={text('switcherCurrent')}
                    >
                      {c.name}
                    </MenuRadioItem>
                  );
                })}
              </MenuRadioGroup>
              {options.length > 1 && (
                <>
                  <MenuSeparator />
                  <MenuRadioGroup
                    label={text('switcherBranchesIn', { clinic: here.name })}
                    value={session.branchId ?? ALL}
                    onValueChange={pickBranch}
                  >
                    {options
                      .filter((b) => !flow.gone.has(b.id))
                      .map((b) => (
                        <MenuRadioItem
                          key={b.id}
                          value={b.id}
                          icon="buildings"
                          busy={busy(b.id)}
                          busyLabel={text('switcherBusy')}
                          checkedLabel={text('switcherCurrent')}
                        >
                          {b.name ?? text('switcherAllBranches')}
                        </MenuRadioItem>
                      ))}
                  </MenuRadioGroup>
                </>
              )}
              {invitations.length > 0 && (
                <>
                  <MenuSeparator />
                  <MenuGroup label={text('switcherInvites')}>
                    {invitations.map((i) => (
                      <MenuNote
                        key={i.id}
                        icon="bell"
                        description={[
                          ...i.roles.map((r) =>
                            r.branchName === null
                              ? text(ROLE_TEXT[r.role])
                              : `${text(ROLE_TEXT[r.role])} · ${r.branchName}`,
                          ),
                          text(i.canAnswer ? 'switcherInviteAnswer' : 'switcherInviteHow'),
                        ].join(' · ')}
                      >
                        {i.clinicName}
                      </MenuNote>
                    ))}
                    {/* Answered in the chooser, by a verified phone (A-09-05; spec A-09 criterion 30). */}
                    <MenuItem value="invitations" icon="arrow-forward">
                      {text('switcherInviteOpen')}
                    </MenuItem>
                  </MenuGroup>
                </>
              )}
            </>
          )}
        </MenuContent>
      </Menu>
      <AskSwitch
        from={asked?.tenantId === here.tenantId ? current : here.name}
        to={asked?.to ?? null}
        onStay={() => {
          setAsked(null);
        }}
        onGo={() => {
          if (asked === null) return;
          // The menu again: it shows the wait, and a refusal.
          setAsked(null);
          setOpen(true);
          send(asked);
        }}
      />
      <span role="alert" className="sr-only">
        {problem ? `${text(problem.title)}. ${text(problem.body)}` : ''}
      </span>
    </>
  );
}
