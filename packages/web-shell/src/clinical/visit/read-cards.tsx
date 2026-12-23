// What surrounds the note, read only in this slice (A-07-11; `A07Visit`): the signed note with the
// sections an addendum is about, the diagnoses, the services, the follow-up, the vitals, «من
// الملف» and the visit's files. A-07-12 and A-07-14 add what is written in them. A price shows only
// when the server sent one.
import type { ClinicalKey } from '@shifa/i18n';
import { Badge, Icon, NoteSection, VitalTile } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { buttonLinkClass } from '../../admin/button-link.tsx';
import { fullDate, wallClock } from '../../appointments/time.ts';
import { formatPrice } from '../../billing/format.ts';
import { CURRENCY_SYMBOL, useBillingText } from '../../billing/text.ts';
import type { Visit } from '../data.ts';
import { Nothing, Panel } from '../panel.tsx';
import {
  dateOn,
  FILE_WORD,
  momentOn,
  REASON_WORD,
  SEVERITY_WORD,
  SIDE_WORD,
  sectionTitle,
  useClinicalText,
} from '../text.ts';

/** «عليه ملحق: تصحيح», or how many when several name the section. */
function useAddendumMark(visit: Visit) {
  const text = useClinicalText();
  return (linkId: string): string | null => {
    const about = visit.addenda.filter((a) => a.linkId === linkId);
    const [only] = about;
    if (!only) return null;
    return about.length === 1
      ? text('addendumMark', { reason: text(REASON_WORD[only.reason]) })
      : text('addendumMarkMany', { count: about.length });
  };
}

/** The note as text: signed, another doctor's draft, or a support session's. */
export function ReadNote({ visit }: { visit: Visit }) {
  const text = useClinicalText();
  const markOf = useAddendumMark(visit);
  const version = visit.template.version;
  return (
    <Panel
      data-testid="visit-note"
      title={text('note')}
      caption={text(visit.state === 'signed' ? 'noteOriginal' : 'noteTemplate', { version })}
    >
      <div className="flex flex-col">
        {visit.sections.map((section) => {
          const mark = markOf(section.linkId);
          return (
            <div
              key={section.linkId}
              className="flex flex-wrap items-start gap-x-3 border-t border-border-default first:border-t-0"
            >
              <NoteSection
                readOnly
                className="min-w-0 flex-1 basis-(--shifa-width-60)"
                title={sectionTitle(text, section.linkId)}
                value={section.text}
                emptyText={text('sectionEmpty')}
              />
              {mark !== null && (
                <span className="pt-4 pb-2">
                  <Badge tone="info" icon="pencil">
                    {mark}
                  </Badge>
                </span>
              )}
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

const ROW =
  'flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border-default py-2 first:border-t-0';

export function DiagnosesCard({ visit }: { visit: Visit }) {
  const text = useClinicalText();
  return (
    <Panel data-testid="visit-diagnoses" title={text('diagnosis')}>
      {visit.diagnoses.length === 0 ? (
        <Nothing>
          {/* What signing needs is said to who can sign. */}
          {text(visit.allowed.includes('sign') ? 'diagnosisNone' : 'diagnosisNoneSigned')}
        </Nothing>
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {visit.diagnoses.map((d) => (
            <li key={d.id} className={ROW}>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <strong className="text-data leading-body">{d.list?.nameAr ?? d.text}</strong>
                <span className="flex flex-wrap items-center gap-2 text-caption leading-body text-text-muted">
                  {d.list === null ? (
                    <Badge tone="outline">{text('diagnosisFreeText')}</Badge>
                  ) : (
                    <bdi dir="ltr">
                      {d.list.code} · {d.list.nameEn}
                    </bdi>
                  )}
                  {d.laterality !== null && <span>{text(SIDE_WORD[d.laterality])}</span>}
                </span>
              </span>
              {d.status === 'resolved' && <Badge tone="neutral">{text('diagnosisResolved')}</Badge>}
              <Badge tone={d.certainty === 'confirmed' ? 'success' : 'neutral'}>
                {text(d.certainty === 'confirmed' ? 'diagnosisConfirmed' : 'diagnosisProvisional')}
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function ServicesCard({ visit }: { visit: Visit }) {
  const text = useClinicalText();
  const billing = useBillingText();
  const priced = visit.services.some((s) => s.price !== undefined);
  return (
    <Panel
      data-testid="visit-services"
      title={text('services')}
      {...(visit.services.length === 0
        ? {}
        : { caption: text(priced ? 'servicesPrices' : 'servicesNoPrice') })}
    >
      {visit.services.length === 0 ? (
        <Nothing>{text('servicesNone')}</Nothing>
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {visit.services.map((s) => (
            <li key={s.invoiceLineId} className={ROW}>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <strong className="text-data leading-body">{s.name}</strong>
                <span className="text-caption leading-body text-text-muted">
                  {[
                    ...(s.quantity > 1 ? [text('serviceQuantity', { count: s.quantity })] : []),
                    s.addedByName === null
                      ? text('serviceReception')
                      : text('serviceAddedBy', { name: s.addedByName }),
                  ].join(' · ')}
                </span>
              </span>
              {s.price !== undefined && (
                <bdi className="text-data font-semibold tabular-nums">
                  {formatPrice(s.price)} {billing(CURRENCY_SYMBOL[s.price.currency])}
                </bdi>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function FollowUpCard({ visit }: { visit: Visit }) {
  const text = useClinicalText();
  const next = visit.followUp;
  const state = next?.appointment.state;
  let word: ClinicalKey = 'followUpBooked';
  if (state === 'cancelled') word = 'followUpCancelled';
  else if (state === 'no_show') word = 'apptNoShow';
  return (
    <Panel data-testid="visit-follow-up" title={text('followUp')}>
      {next === null ? (
        <Nothing>{text('followUpNone')}</Nothing>
      ) : (
        <p className="m-0 flex flex-wrap items-center gap-3 text-data leading-body">
          <b className="tabular-nums">
            {fullDate(next.date)} · {wallClock(next.appointment.startsAt, visit.timeZone)}
          </b>
          <Badge tone={word === 'followUpBooked' ? 'success' : 'neutral'}>{text(word)}</Badge>
        </p>
      )}
    </Panel>
  );
}

type Values = Visit['vitals'][number];

/** The tiles of the newest set; the pressure is one tile whose word says which side is off. */
function useTiles(set: Values) {
  const text = useClinicalText();
  const { values: v, marks: m, bmi } = set;
  const word = (mark: string | null) =>
    mark === 'high' ? text('vitalHigh') : mark === 'low' ? text('vitalLow') : null;
  const sides = [
    ...(word(m.systolic) === null ? [] : [text('vitalSystolic', { word: word(m.systolic) })]),
    ...(word(m.diastolic) === null ? [] : [text('vitalDiastolic', { word: word(m.diastolic) })]),
  ];
  const off = [m.systolic, m.diastolic].find((x) => x === 'high' || x === 'low');
  const pressure =
    v.systolic === null && v.diastolic === null
      ? null
      : `${v.systolic ?? '—'}/${v.diastolic ?? '—'}`;
  return [
    {
      label: text('vitalPressure'),
      value: pressure,
      unit: 'mmHg',
      mark: off ?? m.systolic ?? m.diastolic,
      // Both sides off the same way: the tile's own word says it.
      ...(sides.length > 0 && m.systolic !== m.diastolic ? { meta: sides.join('، ') } : {}),
      className: 'col-span-2',
    },
    { label: text('vitalTemperature'), value: v.temperature, unit: '°C', mark: m.temperature },
    { label: text('vitalPulse'), value: v.pulse, unit: '/min', mark: m.pulse },
    { label: text('vitalSpo2'), value: v.spo2, unit: '%', mark: m.spo2 },
    { label: text('vitalWeight'), value: v.weight, unit: 'kg', mark: 'normal' as const },
    { label: text('vitalHeight'), value: v.height, unit: 'cm', mark: 'normal' as const },
    { label: text('vitalBmi'), value: bmi?.value ?? null, unit: 'kg/m²', mark: m.bmi },
  ].filter((tile) => tile.value !== null);
}

function VitalTiles({ set }: { set: Values }) {
  const text = useClinicalText();
  const tiles = useTiles(set);
  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2">
        {tiles.map(({ mark, ...tile }) => (
          <VitalTile key={tile.label} {...tile} mark={mark ?? 'not_measured'} />
        ))}
      </div>
      <p className="m-0 text-caption leading-body text-text-muted">
        {text(set.rangeSet.source === 'clinic' ? 'vitalsClinicRanges' : 'vitalsPlatformRanges')}
      </p>
    </>
  );
}

export function VitalsCard({ visit }: { visit: Visit }) {
  const text = useClinicalText();
  const [set] = visit.vitals;
  return (
    <Panel
      data-testid="visit-vitals"
      title={text('vitals')}
      {...(set
        ? {
            caption: text('vitalsMeta', {
              name: set.recordedBy.name,
              time: momentOn(set.takenAt, visit),
              count: visit.vitals.length,
            }),
          }
        : {})}
    >
      {set ? <VitalTiles set={set} /> : <Nothing>{text('vitalsNone')}</Nothing>}
    </Panel>
  );
}

function FileRow({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 border-t border-border-default py-2 first:border-t-0">
      <dt className="text-caption leading-body text-text-muted">{name}</dt>
      <dd className="m-0 flex flex-col gap-1 text-data leading-body">{children}</dd>
    </div>
  );
}

function Fact({ main, sub }: { main: string; sub: (string | null)[] }) {
  const rest = sub.filter((s) => s !== null);
  return (
    <span className="flex flex-col">
      <b className="font-medium">{main}</b>
      {rest.length > 0 && (
        <span className="text-caption leading-body text-text-muted">{rest.join(' · ')}</span>
      )}
    </span>
  );
}

/** «من الملف»: what must be seen beside the note (criterion 35). */
export function FromFileCard({ visit, canOpen }: { visit: Visit; canOpen: boolean }) {
  const text = useClinicalText();
  const { allergies, noKnownAllergy, chronic, medications, lastVisit } = visit.summary;
  const said = (source: string) => (source === 'self_reported' ? text('selfReported') : null);
  return (
    <Panel
      data-testid="visit-from-file"
      title={text('fromFile')}
      caption={text('fromFileText')}
      action={
        canOpen && (
          <Link
            to="/patients/$id"
            params={{ id: visit.patient.id }}
            className={buttonLinkClass('secondary')}
          >
            {text('openFile')}
          </Link>
        )
      }
    >
      <dl className="m-0 flex flex-col">
        <FileRow name={text('allergies')}>
          {allergies.length === 0
            ? text(noKnownAllergy ? 'allergiesNone' : 'allergiesNotRecorded')
            : allergies.map((a) => (
                <Fact
                  key={a.historyItemId}
                  main={
                    a.severity === null
                      ? a.agent
                      : `${a.agent} · ${text(SEVERITY_WORD[a.severity])}`
                  }
                  sub={[a.reaction, said(a.source)]}
                />
              ))}
        </FileRow>
        <FileRow name={text('chronic')}>
          {chronic.length === 0
            ? text('chronicNone')
            : chronic.map((c) => (
                <Fact
                  key={c.historyItemId}
                  main={c.name}
                  sub={[
                    c.sinceYear === null ? null : text('since', { year: String(c.sinceYear) }),
                    said(c.source),
                  ]}
                />
              ))}
        </FileRow>
        <FileRow name={text('medications')}>
          {medications.length === 0
            ? text('medicationsNone')
            : medications.map((m) => (
                <Fact
                  key={m.historyItemId}
                  main={m.dose === null ? m.name : `${m.name} · ${m.dose}`}
                  sub={[m.anticoagulant ? text('anticoagulant') : null, said(m.source)]}
                />
              ))}
        </FileRow>
        <FileRow name={text('lastVisit')}>
          {lastVisit === null ? (
            text('lastVisitNone')
          ) : (
            <Fact
              main={`${dateOn(lastVisit.at, visit.timeZone)} · ${lastVisit.visitType}`}
              sub={[lastVisit.doctorName, lastVisit.diagnosisLabel]}
            />
          )}
        </FileRow>
      </dl>
    </Panel>
  );
}

export function FilesCard({ visit }: { visit: Visit }) {
  const text = useClinicalText();
  return (
    <Panel data-testid="visit-files" title={text('files')}>
      {visit.attachments.length === 0 ? (
        <Nothing>{text('filesNone')}</Nothing>
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {visit.attachments.map((file) => (
            <li key={file.id} className={ROW}>
              <Icon name="file-text" size="md" />
              <span className="flex min-w-0 flex-1 flex-col">
                <b className="truncate text-data font-medium">
                  <bdi>{file.fileName ?? text('fileUntitled')}</bdi>
                </b>
                <span className="text-caption leading-body text-text-muted">
                  {[
                    text(FILE_WORD[file.type]),
                    fullDate(file.paperDate),
                    text('fileBy', { name: file.uploadedBy.name }),
                  ].join(' · ')}
                </span>
              </span>
              {file.afterSigning && <Badge tone="info">{text('fileLate')}</Badge>}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
