// Saving a week (slice A-04-08 part 1; `A04Hours` rows "Bookings affected", "Save", "Cancel the
// scheduled change"; criteria 5, 27–29; improvement 27): the client's shift rules first; then the
// preview (`affectedCount`, `firstDates[]`) — 0 saves at once, more asks first; then the save,
// whose answer says how many bookings went to «مواعيد تحتاج نقلاً». `shift_overlap` marks the
// shift and names the other branch; a 400 lands on the shift's line; `stale` and no connection
// keep the edits on screen and save nothing.
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useShell } from '../../providers.tsx';
import { doctorsKey, type Schedule, type SchedulePreview, scheduleKey } from '../data.ts';
import { type Failure, type Overlap, send } from '../outcome.ts';
import {
  checkWeek,
  minutes,
  problemAt,
  requestOf,
  type ShiftProblem,
  type WeekDraft,
} from './week-draft.ts';

export type SaveNotice =
  | { kind: 'saved'; from: string; moved: number }
  | { kind: 'cancelled' }
  | { kind: 'overlap'; overlap: Overlap }
  | { kind: 'effectiveDate' }
  | { kind: 'failure'; failure: Failure };

interface Where {
  tenantId: string;
  branchId: string;
  memberId: string;
}

export function useWeekSave(where: Where, schedule: Schedule | undefined) {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const [problems, setProblems] = useState<Map<string, ShiftProblem>>(new Map());
  const [overlapAt, setOverlapAt] = useState<string | null>(null);
  const [notice, setNotice] = useState<SaveNotice | null>(null);
  const [asking, setAsking] = useState<{ draft: WeekDraft; preview: SchedulePreview } | null>(null);
  const [busy, setBusy] = useState(false);

  const key = scheduleKey(where.tenantId, where.branchId, where.memberId);
  const reload = () => {
    setNotice(null);
    void queryClient.invalidateQueries({ queryKey: key });
    void queryClient.invalidateQueries({ queryKey: doctorsKey(where.tenantId, where.branchId) });
  };

  function refused(draft: WeekDraft, failure: Failure) {
    if (failure.kind === 'overlap') {
      const o = failure.overlap;
      const hit = draft.shifts.find(
        (s) =>
          s.weekday === o.weekday &&
          s.start !== null &&
          s.end !== null &&
          minutes(s.start) === minutes(o.start),
      );
      setOverlapAt(hit?.key ?? null);
      setNotice({ kind: 'overlap', overlap: o });
      return;
    }
    if (failure.kind === 'invalid') {
      const found = new Map<string, ShiftProblem>();
      for (const issue of failure.issues) {
        const at = problemAt(draft, issue.path, issue.reason);
        if (at) found.set(at[0], at[1]);
      }
      if (failure.issues.some((i) => i.reason === 'effective_date')) {
        setNotice({ kind: 'effectiveDate' });
      } else setNotice(null);
      setProblems(found);
      return;
    }
    setNotice({ kind: 'failure', failure });
  }

  async function put(draft: WeekDraft) {
    const body = requestOf(draft, where.branchId, schedule?.updatedAt ?? null);
    const result = await send(() =>
      shell.api.PUT('/scheduling/schedules/{id}', {
        params: { path: { id: where.memberId } },
        body,
      }),
    );
    if (!result.ok) {
      refused(draft, result.failure);
      return null;
    }
    queryClient.setQueryData(key, result.data);
    void queryClient.invalidateQueries({ queryKey: doctorsKey(where.tenantId, where.branchId) });
    setNotice({ kind: 'saved', from: draft.from, moved: result.data.movedToNeedsMoving ?? 0 });
    return result.data;
  }

  /** Checks, previews and saves; the saved schedule, or null when it stopped. */
  async function save(draft: WeekDraft): Promise<Schedule | null> {
    setOverlapAt(null);
    const found = checkWeek(draft);
    setProblems(found);
    if (found.size > 0) {
      setNotice(null);
      return null;
    }
    setBusy(true);
    try {
      const body = requestOf(draft, where.branchId, schedule?.updatedAt ?? null);
      const preview = await send(() =>
        shell.api.POST('/scheduling/schedules/{id}/preview', {
          params: { path: { id: where.memberId } },
          body,
        }),
      );
      if (!preview.ok) {
        refused(draft, preview.failure);
        return null;
      }
      if (preview.data.affectedCount > 0) {
        setAsking({ draft, preview: preview.data });
        return null;
      }
      return await put(draft);
    } finally {
      setBusy(false);
    }
  }

  /** The question answered «حفظ»: saves the draft it asked about. */
  async function confirm(): Promise<Schedule | null> {
    const draft = asking?.draft;
    setAsking(null);
    if (!draft) return null;
    setBusy(true);
    try {
      return await put(draft);
    } finally {
      setBusy(false);
    }
  }

  async function cancelPending(): Promise<boolean> {
    if (!schedule?.updatedAt) return false;
    const updatedAt = schedule.updatedAt;
    const result = await send(() =>
      shell.api.DELETE('/scheduling/schedules/{id}/pending', {
        params: {
          path: { id: where.memberId },
          query: { branchId: where.branchId, expectedUpdatedAt: updatedAt },
        },
      }),
    );
    if (result.ok || (result.failure.kind === 'refused' && result.failure.status === 404)) {
      reload();
      if (result.ok) setNotice({ kind: 'cancelled' });
      return true;
    }
    setNotice({ kind: 'failure', failure: result.failure });
    return false;
  }

  return {
    problems,
    overlapAt,
    notice,
    asking,
    busy,
    save,
    confirm,
    cancelPending,
    reload,
    dismissAsk: () => {
      setAsking(null);
    },
    clearProblems: () => {
      setProblems(new Map());
      setOverlapAt(null);
    },
  };
}
