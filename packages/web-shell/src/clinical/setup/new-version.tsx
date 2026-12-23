// A new version of the platform's ranges (slice A-07-15; gap 26): the notice, then the question with
// what changes in this clinic before the owner takes it. The clinic's own values stay either way.
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  Button,
  Callout,
  useToast,
} from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useShell } from '../../providers.tsx';
import { clinicalResult } from '../data.ts';
import { plain } from '../vitals/model.ts';
import { type ClinicalSettings, isClinicOf } from './data.ts';
import { versionChanges } from './draft.ts';
import { rangeName, type SetupText, useSetupText } from './text.ts';

const words = (text: SetupText, range: { low: string; high: string } | null) =>
  range === null ? text('sourcePending') : `${plain(range.low)}–${plain(range.high)}`;

function Changes({ read }: { read: ClinicalSettings }) {
  const text = useSetupText();
  const changes = versionChanges(read);
  if (changes === null) return <p className="m-0">{text('acceptUnknown')}</p>;
  if (changes.length === 0) return <p className="m-0">{text('acceptSame')}</p>;
  return (
    <section aria-label={text('acceptChanges')} className="flex flex-col gap-2">
      <h3 className="m-0 text-data leading-body font-semibold">{text('acceptChanges')}</h3>
      <ul data-testid="accept-changes" className="m-0 flex flex-col gap-1 ps-5">
        {changes.map(({ key, before, after }) => (
          <li key={key}>
            {text('acceptChange', {
              name: rangeName(text, key) ?? key,
              before: words(text, before),
              after: words(text, after),
            })}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function NewVersion({
  tenantId,
  read,
  dirty,
  readOnly,
  onAccepted,
  onStale,
}: {
  tenantId: string;
  read: ClinicalSettings;
  /** Unsaved changes: they were decided on the version in force, so they go first. */
  dirty: boolean;
  readOnly: boolean;
  onAccepted: (next: ClinicalSettings) => void;
  onStale: () => void;
}) {
  const text = useSetupText();
  const toast = useToast();
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const [asking, setAsking] = useState(false);
  const [failure, setFailure] = useState('');
  const stale = useRef(false);
  const version = read.platform.newVersion;
  if (version === null) return null;

  async function accept(to: string) {
    setFailure(text('acceptFailed'));
    const result = await clinicalResult(() =>
      shell.api.POST('/clinical/settings/accept-platform-version', {
        body: { clinicId: tenantId, version: to },
      }),
    );
    if (!isClinicOf(queryClient, tenantId)) return;
    if (result.kind === 'ok') {
      toast.show({ type: 'success', title: text('acceptedTitle', { version: to }) });
      onAccepted(result.value);
      return;
    }
    if (result.kind === 'refused' && result.code === 'stale') {
      stale.current = true;
      setFailure(text('acceptStale'));
    }
    throw new Error('the version was not accepted');
  }

  return (
    <>
      <Callout
        tone="info"
        data-testid="new-version"
        title={text('newVersionTitle', { version })}
        {...(readOnly
          ? {}
          : {
              action: (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={dirty}
                  onClick={() => {
                    setAsking(true);
                  }}
                >
                  {text('newVersionReview')}
                </Button>
              ),
            })}
      >
        {text(dirty && !readOnly ? 'acceptDirty' : 'newVersionText')}
      </Callout>
      <AlertDialog
        open={asking}
        onOpenChange={(open) => {
          setAsking(open);
          if (!open && stale.current) {
            stale.current = false;
            onStale();
          }
        }}
      >
        <AlertDialogContent
          tone="info"
          title={text('acceptTitle', { version })}
          description={text('acceptText')}
        >
          {/* The dialog's children share one row: the list takes a line of its own over the buttons. */}
          <div className="basis-full text-data leading-body">
            <Changes read={read} />
          </div>
          <AlertDialogCancel>{text('back')}</AlertDialogCancel>
          {/* Never taken unseen: older code than the version does not know its ranges. */}
          {versionChanges(read) !== null && (
            <AlertDialogAction
              variant="primary"
              errorText={failure}
              onAction={() => accept(version)}
            >
              {text('acceptGo')}
            </AlertDialogAction>
          )}
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
