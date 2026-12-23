// «ملفات الزيارة» (slices A-07-11, A-07-14; drawing `A07Visit`; spec A-07 criteria 2, 22, 24): the visit's
// files, opened in the viewer, and «إرفاق ملف» with this visit offered first.
import { Badge, Icon } from '@shifa/ui';
import { fullDate } from '../../appointments/time.ts';
import type { Visit } from '../data.ts';
import { Nothing, Panel } from '../panel.tsx';
import { FILE_WORD, useClinicalText } from '../text.ts';
import { AttachFileButton } from './attach-button.tsx';
import { OpenFile } from './open-file.tsx';
import { useAttached } from './uploads.tsx';

export function VisitFilesCard({ visit, onChanged }: { visit: Visit; onChanged: () => void }) {
  const text = useClinicalText();
  const { patient, attachments, timeZone } = visit;
  useAttached(patient.id, onChanged);
  return (
    <Panel
      data-testid="visit-files"
      title={text('files')}
      action={
        visit.allowed.includes('attach') && (
          <AttachFileButton
            patientId={patient.id}
            name={patient.displayName}
            visitId={visit.id}
            zone={timeZone}
          />
        )
      }
    >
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
              <OpenFile
                file={file}
                files={attachments}
                patientId={patient.id}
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
