// A chart's clinical reads held above its tabs (slice A-07-13): each starts when its tab is first
// shown and is then kept, so going from tab to tab reads nothing more (every read is audited).
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import {
  NO_FILTER,
  RecordDenied,
  recordKey,
  type TimelineFilter,
  useAlerts,
  useHistory,
  useSummary,
  useTimeline,
} from './data.ts';

export type RecordTab = 'clinical' | 'history';

export function useChartRecord({
  tenantId,
  patientId,
  reads,
  tab,
}: {
  tenantId: string;
  patientId: string;
  /** The member reads clinical content, and the chart holds its own (not a merged one). */
  reads: boolean;
  tab: string;
}) {
  const queryClient = useQueryClient();
  const [seen, setSeen] = useState<Record<RecordTab, boolean>>({ clinical: false, history: false });
  const [filter, setFilter] = useState<TimelineFilter>(NO_FILTER);
  if ((tab === 'clinical' || tab === 'history') && !seen[tab]) setSeen({ ...seen, [tab]: true });
  const alerts = useAlerts(tenantId, patientId, reads);
  const clinical = reads && seen.clinical;
  const summary = useSummary(tenantId, patientId, clinical);
  const timeline = useTimeline(tenantId, patientId, filter, clinical);
  const history = useHistory(tenantId, patientId, reads && seen.history);
  const denied = [alerts, summary, timeline, history]
    .map((read) => read.error)
    .find((error) => error instanceof RecordDenied);

  /** After a write: what the chips and the cards say is asked for once more. */
  const changed = useCallback(() => {
    const key = recordKey(tenantId, patientId);
    void queryClient.invalidateQueries({ queryKey: [...key, 'alerts'] });
    void queryClient.invalidateQueries({ queryKey: [...key, 'summary'] });
  }, [queryClient, tenantId, patientId]);

  return { alerts, summary, timeline, history, filter, setFilter, denied, changed };
}

export type ChartRecord = ReturnType<typeof useChartRecord>;
