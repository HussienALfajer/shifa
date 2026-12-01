// The branch form's time zone (slice A-04-08 part 2; `A04BranchZone` rows "The zone field" and
// "Impact"; criteria 1, 30; gaps 36, 37): the zone by search (the short list first, every zone the
// browser knows, Arabic city labels), the time now in the chosen zone and what the screens will
// show; for a branch that exists, the impact of a new zone read from the preview: another offset
// warns that the booked appointments keep their instant and show at another hour (and the counts),
// the same offset says nothing changes.
import { Callout, Combobox, DescriptionList } from '@shifa/ui';
import { useQuery } from '@tanstack/react-query';
import { useShell } from '../providers.tsx';
import { clockIn, dayName, todayIn } from '../scheduling/format.ts';
import { useSchedulingText } from '../scheduling/text.ts';
import { zoneCity, zoneOptions } from '../scheduling/zones.ts';

export interface ZonePreview {
  offsetDiffers: boolean;
  futureCount: number;
  outsideHoursCount: number;
}

/** The impact of moving the branch `branchId` from `held` to `zone`; none for the same zone. */
export function useZonePreview(
  tenantId: string,
  branchId: string | null,
  held: string,
  zone: string,
) {
  const { shell } = useShell();
  return useQuery({
    queryKey: ['clinic', tenantId, 'branch-zone-preview', branchId ?? '', zone],
    queryFn: async (): Promise<ZonePreview> => {
      const { data } = await shell.api.POST('/branches/{id}/time-zone-preview', {
        params: { path: { id: branchId ?? '' } },
        body: { timeZone: zone },
      });
      if (!data) throw new Error('the zone preview failed');
      return data;
    },
    enabled: branchId !== null && zone !== held,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

export function ZoneField({
  held,
  zone,
  preview,
  error,
  onChange,
}: {
  /** The branch's zone as stored (the default for a new branch). */
  held: string;
  zone: string;
  preview: ZonePreview | undefined;
  error: string | undefined;
  onChange: (zone: string) => void;
}) {
  const text = useSchedulingText();
  const items = zoneOptions(text);
  const now = Date.now();
  const today = todayIn(zone, now);
  return (
    <section className="flex flex-col gap-3" aria-label={text('zoneField')}>
      <Combobox
        label={text('zoneField')}
        items={items}
        value={zone}
        placeholder={text('zoneSearch')}
        emptyMessage={text('zoneNone')}
        hint={text('zoneHint')}
        error={error}
        onValueChange={(v) => {
          if (v !== null) onChange(v);
        }}
      />
      <DescriptionList
        aria-label={text('zoneNow')}
        sections={[
          {
            id: 'now',
            rows: [
              {
                id: 'now',
                label: text('zoneNowBranch'),
                value: `${dayName(today)} · ${clockIn(zone, now)}`,
              },
              {
                id: 'shown',
                label: text('zoneShown'),
                value: text('zoneShownValue', { city: zoneCity(text, zone) }),
              },
            ],
          },
        ]}
      />
      {zone !== held && preview?.offsetDiffers === true && (
        <Callout
          tone="warning"
          icon="warning"
          data-notice="zone-diff"
          title={text('zoneDiffTitle', { city: zoneCity(text, zone), old: zoneCity(text, held) })}
        >
          {text('zoneDiffText', { count: preview.futureCount })}
        </Callout>
      )}
      {zone !== held && preview?.offsetDiffers === false && (
        <Callout tone="info" icon="info" data-notice="zone-same">
          {text('zoneSameText', { city: zoneCity(text, zone), old: zoneCity(text, held) })}
        </Callout>
      )}
    </section>
  );
}
