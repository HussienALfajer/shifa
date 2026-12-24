// The voice packs' tables (A-10-02; classification.ts holds the rules). Platform data: Shifa's own
// recordings, one set for every clinic; no clinic and no patient in any of them.
import type { TableClassification } from './classification.ts';

const ACTIONS = 'only in voice pack actions (A-10 criteria 7–11)';

export const VOICE_TABLES: TableClassification = {
  voice_pack_upload: {
    kind: 'global',
    reason:
      'a voice pack’s archive on its way from the super admin; deleted once it is a pack or its day is over; no clinic data',
    roleAccess: {
      voice_pack_upload_platform_read: 'shifa_platform goes on with an upload, in upload actions',
      voice_pack_upload_platform_start:
        'a super admin starts an empty upload of their own, for a day at most',
      voice_pack_upload_platform_continue: 'its own sender adds the next chunk (content only)',
      voice_pack_upload_platform_end:
        'an upload ends as its pack is made, as its sender starts another, or when its day is over',
    },
  },
  voice_pack: {
    kind: 'global',
    reason:
      'a version of the voice pack and its machine check (A-10 criteria 7–11); no clinic data',
    roleAccess: {
      voice_pack_platform_read: `the super admin sees the versions, ${ACTIONS}`,
      voice_pack_platform_add:
        'a super admin adds a version of their upload, unchecked, stamped now, in voice_pack.uploaded',
      voice_pack_platform_check:
        'the check’s result is written once, in voice_pack.checked (a guard keeps the rest)',
    },
  },
  voice_clip_audio: {
    kind: 'global',
    reason: 'the sound of a clip by its hash (A-10 criterion 7): Shifa’s own recordings',
    roleAccess: {
      voice_clip_audio_platform_read: `the machine check and the listener’s player, ${ACTIONS}`,
      voice_clip_audio_platform_add: 'sounds are added with their pack, in voice_pack.uploaded',
    },
  },
  voice_pack_clip: {
    kind: 'global',
    reason: 'which sound a version says under each key (A-10 criterion 7); no clinic data',
    roleAccess: {
      voice_pack_clip_platform_read: `the super admin reviews a version’s clips, ${ACTIONS}`,
      voice_pack_clip_platform_add:
        'clips are added with their pack while it is unchecked, in voice_pack.uploaded',
    },
  },
  voice_clip_mark: {
    kind: 'global',
    reason:
      'what a listener heard in a clip (A-10 criteria 10, 43): verdict, the listener’s name and the super admin; append-only; shifa_app reads the verdict alone',
    roleAccess: {
      voice_clip_mark_platform_read: `the super admin sees each clip’s verdict, ${ACTIONS}`,
      voice_clip_mark_platform_mark:
        'a super admin records a verdict on a clip of a checked version, as themselves, stamped now, in voice_pack.clip_marked',
    },
  },
  voice_pack_release: {
    kind: 'global',
    reason:
      'each publishing of a version and return to one (A-10 criteria 9, 11); append-only; shifa_app reads which and in what order, never who',
    roleAccess: {
      voice_pack_release_platform_read: `the super admin sees which version is in use, ${ACTIONS}`,
      voice_pack_release_platform_release:
        'a super admin publishes or returns to a checked version, as themselves, stamped now, each in its action',
    },
  },
};

/**
 * What a branch says and what became of each call (A-10-03): its document and mute, each room's
 * phrase, each screen's sound (none ever deleted), and the screens' results (append-only).
 */
export const BRANCH_VOICE_TABLES: TableClassification = {
  queue_voice: { kind: 'tenant' },
  queue_voice_room: { kind: 'tenant' },
  queue_voice_screen: {
    kind: 'tenant',
    roleAccess: {
      queue_voice_screen_voice_count:
        'shifa_voice (NOLOGIN) reads which version each screen holds, by column, through voice_pack_screens() only (A-10 criterion 45)',
    },
  },
  queue_call_result: { kind: 'tenant', access: 'append-only' },
};

/**
 * SECURITY DEFINER functions of the voice packs (A-10-02, A-10-03): owned by the NOLOGIN role
 * shifa_voice, which reads which screens are paired and what version they hold, and adds signals to
 * realtime_outbox; EXECUTE for shifa_platform alone. Pinned in test/voice-packs.test.ts and
 * test/queue-voice.test.ts. Signature → what it does.
 */
export const VOICE_FUNCTIONS: Readonly<Record<string, string>> = {
  'voice_pack_screens(text)':
    'how many paired screens, across clinics, last said they hold that version (integer only)',
  'voice_pack_signal(integer)':
    'tells every paired screen seen in the last day, across clinics, that what it may play changed; returns how many (integer only)',
};

/** What shifa_voice reaches of two clinic tables, through that function only. */
export const VOICE_SIGNAL_ACCESS = {
  queue_screen: {
    queue_screen_voice_signal:
      'shifa_voice (NOLOGIN) reads ids and times by column through voice_pack_signal() only, to tell every clinic’s screens that a voice pack was published (A-10 criterion 9)',
  },
  realtime_outbox: {
    realtime_outbox_voice_signal:
      'shifa_voice (NOLOGIN) owns voice_pack_signal() (VOICE_FUNCTIONS) and adds `voice` signals to screens’ channels through it only (A-10 criteria 9, 11, 35)',
  },
} as const;
