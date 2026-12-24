// What admin web's two messaging screens share (slice A-09-05; drawings `A09ClinicMessaging` and
// `A09Platform`): their reads, the word of each state, and the question that takes a reason before
// sending is stopped or allowed again. States, times and counts only: never a number of a clinic or
// a patient, or a text.
import type { Schemas } from '@shifa/api-client-ts';
import type { MessagingKey } from '@shifa/i18n';
import {
  type BadgeTone,
  Button,
  Callout,
  type CalloutTone,
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  type IconName,
  Textarea,
} from '@shifa/ui';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { RefusalCallout } from '../messaging/parts.tsx';
import { useMessagingText } from '../messaging/text.ts';
import { useShell } from '../providers.tsx';

export type ClinicMessaging = Schemas['ClinicMessaging'];
export type PlatformMessaging = Schemas['PlatformMessaging'];

const QUIET = {
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
  staleTime: 0,
} as const;

export const clinicMessagingKey = (id: string) => ['platform', 'clinic', id, 'messaging'] as const;
export const platformMessagingKey = ['platform', 'messaging'] as const;

/** Null when the clinic is gone. */
export function useClinicMessaging(id: string) {
  const { shell } = useShell();
  return useQuery({
    queryKey: clinicMessagingKey(id),
    queryFn: async (): Promise<ClinicMessaging | null> => {
      const { data, response } = await shell.api.GET('/platform/clinics/{id}/messaging', {
        params: { path: { id } },
      });
      if (data) return data;
      if (response.status === 404) return null;
      throw new Error('GET clinic messaging failed');
    },
    ...QUIET,
  });
}

/** While the platform's phone finishes linking. */
const LINKING_MS = 3000;

export function usePlatformMessaging() {
  const { shell } = useShell();
  return useQuery({
    queryKey: platformMessagingKey,
    queryFn: async (): Promise<PlatformMessaging> => {
      const { data } = await shell.api.GET('/platform/messaging');
      if (!data) throw new Error('GET platform messaging failed');
      return data;
    },
    refetchInterval: (query) => (query.state.data?.number.state === 'linking' ? LINKING_MS : false),
    ...QUIET,
  });
}

export interface StateLook {
  word: MessagingKey;
  tone: Extract<BadgeTone, 'success' | 'warning' | 'danger' | 'neutral' | 'info'>;
  icon: IconName;
}

export const STATE_LOOK: Readonly<Record<ClinicMessaging['state'] | 'unseen', StateLook>> = {
  not_included: { word: 'adminStateNotIncluded', tone: 'neutral', icon: 'minus' },
  not_linked: { word: 'adminStateNotLinked', tone: 'neutral', icon: 'minus' },
  scanning: { word: 'adminStateScanning', tone: 'info', icon: 'clock' },
  linking: { word: 'adminStateLinking', tone: 'info', icon: 'clock' },
  linked: { word: 'adminStateLinked', tone: 'success', icon: 'check-circle' },
  unlinked_by_phone: { word: 'adminStateUnlinked', tone: 'danger', icon: 'x-circle' },
  paused: { word: 'adminStatePaused', tone: 'warning', icon: 'warning' },
  awaiting_resume: { word: 'adminStateAwaiting', tone: 'warning', icon: 'clock' },
  gateway_down: { word: 'adminStateDown', tone: 'warning', icon: 'warning' },
  stopped_by_platform: { word: 'adminStateStopped', tone: 'danger', icon: 'x-circle' },
  unseen: { word: 'adminStateUnseen', tone: 'warning', icon: 'clock' },
};

const REASON_MIN = 3;
const REASON_MAX = 500;

/** A question that is answered with a reason, which the server keeps and an owner may read. */
export function ReasonDialog({
  title,
  description,
  warning,
  hint,
  confirm,
  danger = false,
  busy,
  refused,
  onClose,
  onConfirm,
}: {
  title: string;
  description?: string;
  warning: { tone: CalloutTone; title: string; text: string };
  hint: string;
  confirm: string;
  danger?: boolean;
  busy: boolean;
  refused: string | null;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const text = useMessagingText();
  const [reason, setReason] = useState('');
  const [short, setShort] = useState(false);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent title={title} description={description} closeLabel={text('close')}>
        <Callout tone={warning.tone} icon="warning" title={warning.title}>
          {warning.text}
        </Callout>
        <Textarea
          label={text('adminReason')}
          dir="auto"
          required
          rows={2}
          maxLength={REASON_MAX}
          value={reason}
          hint={hint}
          error={short ? text('adminReasonShort') : undefined}
          onValueChange={(value) => {
            setReason(value);
            setShort(false);
          }}
        />
        <RefusalCallout code={refused} />
        <DialogActions>
          <DialogClose>{text('back')}</DialogClose>
          <Button
            variant={danger ? 'danger' : 'primary'}
            loading={busy}
            onClick={() => {
              const said = reason.trim();
              if (said.length < REASON_MIN) setShort(true);
              else onConfirm(said);
            }}
          >
            {confirm}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
