// The bell of the top bar, with how many notices the member has not read (slice A-09-06; `A09Bell`),
// its panel, and the appointment a notice leads to. Who has no notices sees no bell.
import { NoticeBell } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef, useState } from 'react';
import { useWorkingBranch } from '../../appointments/branch.ts';
import { AppointmentDrawer } from '../../appointments/detail/detail-drawer.tsx';
import { useShell } from '../../providers.tsx';
import type { SessionView } from '../../session.ts';
import { hasNotices, noticesKey, useNoticeCount } from '../reception-data.ts';
import { NoticesPanel } from './notices-panel.tsx';

export function Bell({ session }: { session: SessionView }) {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const workingBranch = useWorkingBranch();
  const tenantId = session.tenantId ?? '';
  const { userId } = session;
  const has = hasNotices(session);
  const count = useNoticeCount(tenantId, userId, has);
  const [open, setOpen] = useState(false);
  const [appointment, setAppointment] = useState<{ id: string; branchId: string } | null>(null);
  const bell = useRef<HTMLSpanElement>(null);
  const close = useCallback(() => {
    setOpen(false);
    bell.current?.querySelector('button')?.focus();
  }, []);
  if (!has) return null;

  async function read(body: { ids: string[] } | { upTo: string }) {
    try {
      const { data } = await shell.api.POST('/me/notices/read', { body });
      if (data) queryClient.setQueryData([...noticesKey(tenantId, userId), 'count'], data);
    } catch {
      // Not read now: it stays unread, and the next press tries again.
    }
    await queryClient.invalidateQueries({ queryKey: noticesKey(tenantId, userId) });
  }

  return (
    <>
      <span ref={bell} className="inline-flex">
        <NoticeBell
          count={count.data?.unread ?? 0}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => {
            if (open) close();
            else setOpen(true);
          }}
        />
      </span>
      {open && (
        <NoticesPanel
          tenantId={tenantId}
          userId={userId}
          onRead={(what) => void read(what)}
          onAppointment={({ id, branchId }) => {
            const at = branchId ?? workingBranch;
            if (at !== null) setAppointment({ id, branchId: at });
          }}
          onClose={close}
        />
      )}
      {appointment !== null && (
        <AppointmentDrawer
          key={appointment.id}
          branchId={appointment.branchId}
          id={appointment.id}
          onClose={() => {
            setAppointment(null);
          }}
        />
      )}
    </>
  );
}
