// «حقول ملف المريض» (slice A-03-10), as the owner approved `A03Fields` on 2026-11-27 (contract rows
// "List", "Order within a section", "Archive, restore"; criteria 14, 15, 17, 37–39): the owner's
// definitions (`GET /patients/fields/definitions`) by section, each with its type icon, flags and
// roles, moved up or down within its section (`PUT /patients/fields/order`); the two meters (used
// of the plan's limit, searchable of 5); the archived fields with the days left and the charts
// holding values, restored (improvement 8); «حقل جديد» and «تعديل» open the panel. States: loading,
// none yet, error, the limit full, a support session reading.
import {
  Button,
  Callout,
  Card,
  CardBody,
  EmptyState,
  Icon,
  RecordList,
  SkeletonGroup,
  SkeletonText,
  useToast,
} from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { Link, Navigate } from '@tanstack/react-router';
import { useState } from 'react';
import { AppFrame } from '../../account/app-frame.tsx';
import { useSignedIn } from '../../account/data.ts';
import { errorFacts } from '../../client.ts';
import { isSupport } from '../../guard.ts';
import { useShell } from '../../providers.tsx';
import { ReadOnlyNote } from '../../support/support-banner.tsx';
import {
  definitionsKey,
  type FieldDefinition,
  type FieldDefinitions,
  holds,
  patientsKey,
  useFieldDefinitions,
} from '../data.ts';
import { usePatientText } from '../text.ts';
import { FieldPanel } from './field-panel.tsx';
import { fieldDetails, TYPE_ICON } from './field-text.ts';
import { archivedItem, Meter, type Section, SectionCard, sectionsOf } from './fields-parts.tsx';

const PURGE_DAYS = 30;

export function FieldsPage() {
  const session = useSignedIn();
  if (!session) return null;
  if (!holds(session, 'patients.fields.manage') || session.tenantId === null) {
    return <Navigate to="/settings" replace />;
  }
  return <Fields tenantId={session.tenantId} readOnly={isSupport(session)} />;
}

type Panel = { field: FieldDefinition | null } | null;

function Fields({ tenantId, readOnly }: { tenantId: string; readOnly: boolean }) {
  const text = usePatientText();
  const { shell } = useShell();
  const toast = useToast();
  const queryClient = useQueryClient();
  const list = useFieldDefinitions(tenantId);
  const [panel, setPanel] = useState<Panel>(null);
  const [note, setNote] = useState<string | null>(null);
  const data = list.data;
  // The registration form's fields follow every change at once (review N1).
  const reload = () => {
    void queryClient.invalidateQueries({ queryKey: definitionsKey(tenantId) });
    void queryClient.invalidateQueries({ queryKey: [...patientsKey(tenantId), 'form-fields'] });
  };

  async function move(sections: Section[], s: number, i: number, by: -1 | 1) {
    if (!data) return;
    const next = sections.map((x) => ({ title: x.title, keys: x.fields.map((f) => f.key) }));
    const keys = next[s]?.keys;
    const a = keys?.[i];
    const b = keys?.[i + by];
    if (!keys || a === undefined || b === undefined) return;
    keys[i] = b;
    keys[i + by] = a;
    setNote(null);
    const { data: saved, error } = await shell.api.PUT('/patients/fields/order', {
      body: { sections: next, expectedUpdatedAt: data.listUpdatedAt },
    });
    if (saved) {
      queryClient.setQueryData<FieldDefinitions>(definitionsKey(tenantId), saved);
      return;
    }
    if (errorFacts(error).code === 'stale' || errorFacts(error).code === 'validation_failed') {
      setNote(text('orderStale'));
    }
    reload();
  }

  async function restore(f: FieldDefinition) {
    setNote(null);
    const {
      data: restored,
      error,
      response,
    } = await shell.api.POST('/patients/fields/{key}/restore', {
      params: { path: { key: f.key } },
    });
    if (restored) toast.show({ type: 'success', title: text('fieldRestoredToast') });
    else if (response.status === 404) toast.show({ type: 'info', title: text('fieldGoneToast') });
    else if (errorFacts(error).code === 'searchable_limit') {
      setNote(text('searchableFull', { max: data?.limits.searchableMax ?? 5 }));
    } else if (errorFacts(error).code === 'validation_failed') setNote(text('errFieldLabelTaken'));
    reload();
  }

  const full = data !== undefined && data.limits.used >= data.limits.max;
  const sections = data ? sectionsOf(data.fields) : [];
  const archived = data ? data.fields.filter((f) => f.state === 'archived') : [];
  const days = text('daysCount', { count: PURGE_DAYS });

  let content;
  if (list.isPending) {
    content = (
      <Card>
        <CardBody>
          <SkeletonGroup label={text('fieldsLoading')}>
            <SkeletonText lines={6} />
          </SkeletonGroup>
        </CardBody>
      </Card>
    );
  } else if (data === undefined) {
    content = (
      <Card>
        <CardBody>
          <EmptyState
            headingLevel={2}
            icon="warning"
            title={text('fieldsFailedTitle')}
            description={text('fieldsFailedText')}
            actions={
              <Button variant="primary" onClick={() => void list.refetch()}>
                {text('retry')}
              </Button>
            }
          />
        </CardBody>
      </Card>
    );
  } else if (sections.length === 0 && archived.length === 0) {
    content = (
      <Card>
        <CardBody>
          <EmptyState
            headingLevel={2}
            art="jasmine"
            title={text('fieldsEmptyTitle')}
            description={text('fieldsEmptyText')}
            actions={
              !readOnly && (
                <Button
                  variant="primary"
                  startIcon="plus"
                  disabled={full}
                  onClick={() => {
                    setPanel({ field: null });
                  }}
                >
                  {text('fieldNew')}
                </Button>
              )
            }
          />
        </CardBody>
      </Card>
    );
  } else {
    content = (
      <>
        {sections.map((s, si) => (
          <SectionCard
            key={s.title}
            title={s.title}
            line={text('sectionCount', { count: s.fields.length })}
          >
            <RecordList
              aria-label={s.title}
              layout="stack"
              size="sm"
              framed={false}
              items={s.fields.map((f, i) => ({
                id: f.key,
                title: f.label,
                icon: TYPE_ICON[f.type],
                details: fieldDetails(text, f),
                ...(readOnly
                  ? {}
                  : {
                      tools: [
                        {
                          icon: 'caret-up' as const,
                          label: text('moveUp', { label: f.label }),
                          disabled: i === 0,
                          onClick: () => void move(sections, si, i, -1),
                        },
                        {
                          icon: 'caret-down' as const,
                          label: text('moveDown', { label: f.label }),
                          disabled: i === s.fields.length - 1,
                          onClick: () => void move(sections, si, i, 1),
                        },
                      ],
                      action: {
                        label: text('edit'),
                        onClick: () => {
                          setPanel({ field: f });
                        },
                      },
                    }),
              }))}
            />
          </SectionCard>
        ))}
        {archived.length > 0 && (
          <SectionCard
            title={text('archivedFieldsTitle')}
            line={text('archivedFieldsText', { days })}
          >
            <RecordList
              aria-label={text('archivedFieldsList')}
              layout="stack"
              size="sm"
              framed={false}
              items={archived.map((f) =>
                archivedItem(text, f, readOnly ? null : () => void restore(f)),
              )}
            />
          </SectionCard>
        )}
      </>
    );
  }

  return (
    <AppFrame current="settings" title="" description="">
      <div>
        <Link to="/settings" className="inline-flex items-center gap-1 text-data font-medium">
          <Icon name="arrow-back" />
          {text('settingsBack')}
        </Link>
      </div>
      <div className="flex flex-wrap items-end gap-4">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h1 className="m-0 text-heading-md leading-heading font-semibold">
            {text('fieldsTitle')}
          </h1>
          <p className="m-0 text-data leading-body text-text-muted">{text('fieldsLine')}</p>
        </div>
        {readOnly ? (
          <ReadOnlyNote />
        ) : (
          data !== undefined &&
          (sections.length > 0 || archived.length > 0) && (
            <Button
              variant="primary"
              startIcon="plus"
              disabled={full}
              onClick={() => {
                setPanel({ field: null });
              }}
            >
              {text('fieldNew')}
            </Button>
          )
        )}
      </div>
      <Callout tone="info" icon="stethoscope" title={text('fieldsMedicalTitle')}>
        {text('fieldsMedicalText')}
      </Callout>
      {full && (
        <Callout tone="warning" title={text('fieldsFullTitle', { max: data.limits.max })}>
          {text('fieldsFullText', { days })}
        </Callout>
      )}
      {note !== null && <Callout tone="warning">{note}</Callout>}
      {data !== undefined && (
        <Card>
          <CardBody>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <Meter
                label={text('meterFields')}
                used={data.limits.used}
                max={data.limits.max}
                note={text('meterFieldsNote', { days })}
              />
              <Meter
                label={text('meterSearchable')}
                used={data.limits.searchableUsed}
                max={data.limits.searchableMax}
                note={text('meterSearchNote')}
              />
            </div>
          </CardBody>
        </Card>
      )}
      {content}
      {panel && data && (
        <FieldPanel
          field={panel.field}
          limits={data.limits}
          onClose={() => {
            setPanel(null);
          }}
          onReload={() => {
            setPanel(null);
            reload();
          }}
          onSaved={(_, kind) => {
            setPanel(null);
            toast.show({
              type: 'success',
              title: text(
                kind === 'added'
                  ? 'fieldAddedToast'
                  : kind === 'archived'
                    ? 'fieldArchivedToast'
                    : 'fieldSavedToast',
              ),
            });
            reload();
          }}
        />
      )}
    </AppFrame>
  );
}
