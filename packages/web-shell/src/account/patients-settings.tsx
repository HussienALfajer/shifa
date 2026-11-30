// Clinic settings «المرضى» (slice A-03-10), as the owner approved `A03MyPatients` on 2026-11-27
// (contract rows «مرضاي فقط», "Change", "Impact" and the fields link; criteria 11, 41): the
// switch of `patients.my_patients_only` from `GET /clinic/settings` (`myPatientsOnly`: value,
// source, lock), saved alone with `PATCH /clinic/settings`; where the value comes from; the A-02
// lock (Badge, Callout, the switch disabled); its impact in numbers (improvement 7, left out when
// it fails or when locked); saved and failed; a 409 `setting_locked` reads again. Beside it, the
// link to «حقول ملف المريض» with its use. A support session reads, the switch disabled.
import {
  Badge,
  Callout,
  Card,
  DescriptionList,
  Icon,
  RecordList,
  SkeletonGroup,
  SkeletonText,
  Switch,
} from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { errorFacts } from '../client.ts';
import { impactKey, useFieldDefinitions, useMyPatientsImpact } from '../patients/data.ts';
import { usePatientText } from '../patients/text.ts';
import { useShell } from '../providers.tsx';
import { useReadOnly } from '../support/support-banner.tsx';
import { settingsKey, useClinicSettings } from './data.ts';
import { LoadFailed } from './load-failed.tsx';

interface Note {
  tone: 'success' | 'danger' | 'warning';
  title?: string;
  text: string;
}

export const FIELDS_PATH = '/settings/patient-fields';

function MyPatientsCard({ tenantId }: { tenantId: string }) {
  const text = usePatientText();
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const readOnly = useReadOnly();
  const settings = useClinicSettings(tenantId, true);
  const setting = settings.data?.myPatientsOnly;
  const locked = setting?.locked === true;
  const impact = useMyPatientsImpact(tenantId, setting !== undefined && !locked);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note | null>(null);

  async function change(next: boolean) {
    setBusy(true);
    setNote(null);
    try {
      const { data, error } = await shell.api.PATCH('/clinic/settings', {
        body: { myPatientsOnly: next },
      });
      if (!data) {
        if (errorFacts(error).code === 'setting_locked') {
          await queryClient.invalidateQueries({ queryKey: settingsKey(tenantId) });
          setNote({ tone: 'warning', text: text('myLockedMeanwhile') });
          return;
        }
        setNote({ tone: 'danger', title: text('myFailedTitle'), text: text('myFailedText') });
        return;
      }
      queryClient.setQueryData(settingsKey(tenantId), data);
      void queryClient.invalidateQueries({ queryKey: impactKey(tenantId) });
      setNote({
        tone: 'success',
        text: text(data.myPatientsOnly.value ? 'mySavedOn' : 'mySavedOff'),
      });
    } catch {
      setNote({ tone: 'danger', title: text('myFailedTitle'), text: text('myFailedText') });
    } finally {
      setBusy(false);
    }
  }

  let source = '';
  if (setting) {
    if (locked) source = text('mySourceAdmin');
    else if (setting.source === 'organization') source = text('mySourceClinic');
    // Set by the administration for the platform or the plan, without a lock (review N4).
    else if (setting.source === 'platform' || setting.source === 'plan') {
      source = text('mySourceAdmin');
    } else source = text(setting.value ? 'mySourceDefaultOn' : 'mySourceDefaultOff');
  }
  const numbers = impact.data;

  return (
    // The hook for the journeys sits on a wrapper: Card does not pass `data-*` on.
    <div data-testid="my-patients">
      <Card className="gap-4 p-(--shifa-card-padding)">
        <div className="flex items-start gap-2">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h2 className="m-0 text-heading-sm leading-heading font-semibold">{text('myTitle')}</h2>
            <p className="m-0 text-data leading-body text-text-muted">{text('myText')}</p>
          </div>
          {locked && (
            <Badge tone="warning" icon="clock">
              {text('myLocked')}
            </Badge>
          )}
        </div>
        {setting === undefined && settings.isError ? (
          <LoadFailed retry={settings.refetch} />
        ) : setting === undefined ? (
          <SkeletonGroup label={text('myTitle')}>
            <SkeletonText lines={3} />
          </SkeletonGroup>
        ) : (
          <>
            {locked && <Callout tone="info">{text('myLockedText')}</Callout>}
            <Switch
              checked={setting.value}
              disabled={locked || readOnly || busy}
              description={text('mySwitchDesc')}
              onCheckedChange={(next) => void change(next)}
            >
              {text('mySwitch')}
            </Switch>
            <span className="text-caption leading-body text-text-muted">{source}</span>
            {!locked && numbers !== undefined && (
              <DescriptionList
                aria-label={text('myImpact')}
                sections={[
                  {
                    id: 'impact',
                    title: text('myImpact'),
                    rows: [
                      {
                        id: 'doctors',
                        label: text('myImpactDoctors'),
                        value:
                          numbers.ownerDoctors > 0
                            ? `${text('myImpactDoctorsValue', {
                                covered: numbers.doctorsCovered,
                                total: numbers.doctorsTotal,
                              })} (${text('myImpactOwners', { count: numbers.ownerDoctors })})`
                            : text('myImpactDoctorsValue', {
                                covered: numbers.doctorsCovered,
                                total: numbers.doctorsTotal,
                              }),
                      },
                      {
                        id: 'charts',
                        label: text('myImpactCharts'),
                        value: text(setting.value ? 'myImpactChartsOn' : 'myImpactChartsOff', {
                          charts: text('chartsCount', { count: numbers.chartsWithoutDoctor }),
                        }),
                      },
                      {
                        id: 'seen',
                        label: text('myImpactSeen'),
                        value: text('myImpactSeenValue'),
                      },
                    ],
                  },
                ]}
              />
            )}
            {note && (
              <Callout tone={note.tone} {...(note.title ? { title: note.title } : {})}>
                {note.text}
              </Callout>
            )}
          </>
        )}
      </Card>
    </div>
  );
}

function FieldsLinkCard({ tenantId }: { tenantId: string }) {
  const text = usePatientText();
  const navigate = useNavigate();
  const list = useFieldDefinitions(tenantId);
  const limits = list.data?.limits;
  return (
    <Card className="gap-4 p-(--shifa-card-padding)">
      <div className="flex min-w-0 flex-col gap-1">
        <h2 className="m-0 text-heading-sm leading-heading font-semibold">{text('fieldsTitle')}</h2>
        <p className="m-0 text-data leading-body text-text-muted">{text('fieldsLinkText')}</p>
      </div>
      <RecordList
        aria-label={text('fieldsTitle')}
        layout="stack"
        size="sm"
        items={[
          {
            id: 'fields',
            title: text('fieldsTitle'),
            icon: 'file-text',
            href: FIELDS_PATH,
            details: limits
              ? [
                  { text: text('meterUse', { used: limits.used, max: limits.max }) },
                  {
                    text: text('fieldsSearchUse', {
                      used: limits.searchableUsed,
                      max: limits.searchableMax,
                    }),
                  },
                ]
              : [],
          },
        ]}
        onOpen={(_, event) => {
          event.preventDefault();
          void navigate({ to: FIELDS_PATH });
        }}
      />
    </Card>
  );
}

/** «المرضى» on the clinic's settings page. */
export function PatientsSettings({ tenantId }: { tenantId: string }) {
  const text = usePatientText();
  return (
    <section className="flex flex-col gap-4" aria-labelledby="settings-patients">
      <h2
        id="settings-patients"
        className="m-0 flex items-center gap-2 text-heading-sm leading-heading font-semibold"
      >
        <Icon name="file-text" />
        {text('settingsPatients')}
      </h2>
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
        <MyPatientsCard tenantId={tenantId} />
        <FieldsLinkCard tenantId={tenantId} />
      </div>
    </section>
  );
}
