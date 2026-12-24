// «الحجز عبر الإنترنت» at `/settings/online-booking` (slice A-11a-03; `A11Online`, approved 2026-12-24;
// spec A-11a criteria 14, 45, 46, 56, 64): for `booking.online.manage`. The owner and a receptionist
// set every doctor's rules in the branches they work in; a doctor their own, reached from «أوقات
// عملي», without the other pages and with what a patient brings to read.
import { Card, EmptyState, RecordList, Select } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import { isOwner, useActiveClinic, useSignedIn } from '../account/data.ts';
import { useBelowDesktop } from '../auth/media.ts';
import { Leave } from '../clinical/leave.tsx';
import { schedulingAccess } from '../scheduling/data.ts';
import { useSchedulingText } from '../scheduling/text.ts';
import type { SessionView } from '../session.ts';
import { useBranchList } from '../team/data.ts';
import { type OnlineRule, onlineRulesKey, useOnlineRules } from './data.ts';
import { Denied, Failed, Loading, PublicFrame } from './frame.tsx';
import { isDirty, type OnlineDraft } from './online-draft.ts';
import { modeWord, OnlineForm } from './online-form.tsx';
import { titled, usePublicPageText } from './text.ts';

/** Reads and sets their own rules only, whichever branch. */
const doctorOnly = (session: SessionView): boolean =>
  session.support === null &&
  session.roles.some((r) => r.role === 'doctor') &&
  !session.roles.some((r) => r.role === 'owner' || r.role === 'receptionist');

/** The branches whose rules the member may set: the active one, or all of a clinic-wide session's. */
function useRuleBranches(session: SessionView | undefined): readonly string[] {
  const clinic = useActiveClinic(session);
  const support = session !== undefined && session.support !== null;
  // A support session has no clinic of its own in GET /me/clinics.
  const all = useBranchList(session?.tenantId ?? '', support).data?.active;
  if (!session) return [];
  if (session.branchId !== null) return [session.branchId];
  return ((support ? all : clinic?.branches) ?? []).map((b) => b.id);
}

function Whole({
  rules,
  own,
  refresh,
}: {
  rules: readonly OnlineRule[];
  own: boolean;
  refresh: (saved: OnlineRule | null) => Promise<void>;
}) {
  const text = usePublicPageText();
  const narrow = useBelowDesktop();
  const [picked, setPicked] = useState<string | null>(null);
  // What was typed for one doctor stays while another's rules are read.
  const [drafts, setDrafts] = useState<Readonly<Record<string, OnlineDraft>>>({});
  const chosen = rules.find((r) => r.scheduleId === picked) ?? rules[0];
  if (chosen === undefined)
    return (
      <Card className="p-(--shifa-card-padding)">
        <EmptyState
          icon="clock"
          headingLevel={2}
          title={text('onlineNoneTitle')}
          description={text('onlineNoneText')}
        />
      </Card>
    );
  const typed = (rule: OnlineRule) => {
    const draft = drafts[rule.scheduleId];
    return draft !== undefined && isDirty(rule, draft);
  };
  const name = (rule: OnlineRule) => titled(text, rule.doctor.name);
  const state = (rule: OnlineRule) => text(rule.on ? 'onlineOn' : 'onlineOff');
  const set = (id: string, draft: OnlineDraft | undefined) => {
    setDrafts((now) => {
      const rest = Object.fromEntries(Object.entries(now).filter(([key]) => key !== id));
      return draft === undefined ? rest : { ...rest, [id]: draft };
    });
  };
  // A doctor with one branch has nothing to choose from.
  const choose = !own || rules.length > 1;
  return (
    <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
      <Leave dirty={rules.some(typed)} />
      {choose &&
        (narrow ? (
          <Select
            label={text('onlineChoose')}
            value={chosen.scheduleId}
            items={rules.map((r) => ({
              value: r.scheduleId,
              label: `${name(r)} · ${r.branch.name} · ${state(r)}`,
            }))}
            onValueChange={(id) => {
              if (id !== null) setPicked(id);
            }}
          />
        ) : (
          <div className="w-(--shifa-width-80) shrink-0">
            <RecordList
              aria-label={text('onlineDoctors')}
              layout="stack"
              size="sm"
              items={rules.map((r) => ({
                id: r.scheduleId,
                title: name(r),
                href: `#${r.scheduleId}`,
                details: [
                  { badge: state(r), tone: r.on ? ('success' as const) : ('neutral' as const) },
                  { text: `${r.branch.name} · ${modeWord(text, r)}` },
                  ...(typed(r) ? [{ text: text('unsaved') }] : []),
                ],
                current: r === chosen,
              }))}
              onOpen={(id, event) => {
                event.preventDefault();
                setPicked(id);
              }}
            />
          </div>
        ))}
      <div className="min-w-0 flex-1">
        <OnlineForm
          key={chosen.scheduleId}
          rule={chosen}
          draft={drafts[chosen.scheduleId]}
          writesBring={!own}
          onDraft={(draft) => {
            set(chosen.scheduleId, draft);
          }}
          onSaved={async (saved, keep) => {
            await refresh(saved);
            if (!keep) set(chosen.scheduleId, undefined);
          }}
        />
      </div>
    </div>
  );
}

export function OnlineBookingPage() {
  const text = usePublicPageText();
  const scheduling = useSchedulingText();
  const queryClient = useQueryClient();
  const session = useSignedIn();
  const tenantId = session?.tenantId ?? '';
  const allowed = session?.permissions.includes('booking.online.manage') === true;
  const branches = useRuleBranches(allowed ? session : undefined);
  const read = useOnlineRules(tenantId, branches);
  if (!session) return null;
  const own = doctorOnly(session);
  const owner = isOwner(session);
  const access = schedulingAccess(session);

  let body: ReactNode;
  if (!allowed)
    body = <Denied title={text('onlineDeniedTitle')}>{text('onlineDeniedText')}</Denied>;
  else if (read.data)
    body = (
      <Whole
        rules={read.data}
        own={own}
        refresh={async (saved) => {
          const key = onlineRulesKey(tenantId);
          if (saved !== null) {
            queryClient.setQueryData<OnlineRule[]>([...key, ...branches], (now) =>
              now?.map((r) => (r.scheduleId === saved.scheduleId ? saved : r)),
            );
          }
          // One text of a type stands in several doctors' rules: read them all again.
          await queryClient.invalidateQueries({ queryKey: key });
        }}
      />
    );
  else if (read.isError) body = <Failed retry={() => void read.refetch()} />;
  else body = <Loading />;

  const from = owner ? (
    <Link key="from" to="/settings">
      {text('settings')}
    </Link>
  ) : access.manage ? (
    <Link key="from" to="/settings/scheduling/hours">
      {scheduling('hoursTitle')}
    </Link>
  ) : access.ownOnly ? (
    <Link key="from" to="/account/hours">
      {scheduling('myHoursTitle')}
    </Link>
  ) : (
    text('settings')
  );
  return (
    <PublicFrame
      place={owner ? 'settings' : access.manage ? 'scheduling' : 'myHours'}
      from={from}
      title={text('onlineTitle')}
      text={text('onlineText')}
      // The other two pages are the owner's.
      tab={session.permissions.includes('public.page.manage') ? 'online' : undefined}
      allowed={allowed}
    >
      {body}
    </PublicFrame>
  );
}
