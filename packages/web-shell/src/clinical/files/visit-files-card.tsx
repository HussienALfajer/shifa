// «ملفات الزيارة» (slices A-07-11, A-07-14; drawing `A07Visit`; spec A-07 criteria 2, 22, 24): the visit's
// files, opened in the viewer, and «إرفاق ملف» with this visit offered first. Where the clinic has a
// dental chart, a photo is added with the teeth it shows (B-01-07).
import { Badge, Button, Icon } from '@shifa/ui';
import { useState } from 'react';
import { fullDate } from '../../appointments/time.ts';
import type { Visit } from '../data.ts';
import { Nothing, Panel } from '../panel.tsx';
import { teethWords, useDentalText } from '../teeth/text.ts';
import { FILE_WORD, useClinicalText } from '../text.ts';
import { AttachFileButton } from './attach-button.tsx';
import { OpenFile } from './open-file.tsx';
import { usePatientTeeth } from './patient-teeth.ts';
import { PhotoDialog, type PhotoKind } from './photo-dialog.tsx';
import { useAttached } from './uploads.tsx';

export function VisitFilesCard({ visit, onChanged }: { visit: Visit; onChanged: () => void }) {
  const text = useClinicalText();
  const dental = useDentalText();
  const teeth = usePatientTeeth();
  const [adding, setAdding] = useState<PhotoKind | null>(null);
  const { patient, attachments, timeZone } = visit;
  useAttached(patient.id, onChanged);
  const may = visit.allowed.includes('attach');
  return (
    <Panel
      data-testid="visit-files"
      title={teeth === null ? text('files') : dental('filesTitle')}
      action={
        may && (
          <AttachFileButton
            patientId={patient.id}
            name={patient.displayName}
            visitId={visit.id}
            zone={timeZone}
          />
        )
      }
    >
      {may && teeth !== null && (
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            startIcon="plus"
            onClick={() => {
              setAdding('film_photo');
            }}
          >
            {dental('photoAddFilm')}
          </Button>
          <Button
            size="sm"
            startIcon="plus"
            onClick={() => {
              setAdding('photo');
            }}
          >
            {dental('photoAdd')}
          </Button>
        </div>
      )}
      {adding !== null && teeth !== null && (
        <PhotoDialog
          patientId={patient.id}
          name={patient.displayName}
          visitId={visit.id}
          zone={timeZone}
          teeth={teeth}
          kind={adding}
          onClose={() => {
            setAdding(null);
          }}
        />
      )}
      {attachments.length === 0 ? (
        <Nothing>{text('filesNone')}</Nothing>
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {attachments.map((file) => (
            <li
              key={file.id}
              className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border-default py-2 first:border-t-0"
            >
              <Icon name="file-text" size="md" />
              <span className="flex min-w-0 flex-1 flex-col">
                <b className="text-data leading-body font-medium">
                  {text(FILE_WORD[file.type])}
                  {file.teeth.length > 0 && ` · ${teethWords(dental, file.teeth)}`}
                </b>
                <span className="text-caption leading-body wrap-anywhere text-text-muted">
                  <bdi className="whitespace-nowrap">{fullDate(file.paperDate)}</bdi>
                  {' · '}
                  <bdi>{file.fileName ?? text('fileUntitled')}</bdi>
                  {` · ${text('fileBy', { name: file.uploadedBy.name })}`}
                </span>
              </span>
              {file.afterSigning && <Badge tone="info">{text('fileLate')}</Badge>}
              <OpenFile
                file={file}
                files={attachments}
                patientId={patient.id}
                name={patient.displayName}
                visitId={visit.id}
                zone={timeZone}
                onChanged={onChanged}
              />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
