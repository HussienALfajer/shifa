// «رسائل المرضى» (spec A-09 criteria 1, 5, 6, 35, 51; slice A-09-03; the screen contract's rows of
// that page): the clinic's switch per event, its wordings, and what a delay tells whom. An answer
// never calls a queued message sent. Every write carries the version it was decided on.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { MESSAGE_RULES, MessageEvent, MessagePlaceholderKey } from './messaging-texts.ts';
import { WhatsAppStateName } from './messaging-whatsapp.ts';

const Stamp = z.iso.datetime();
const count = z.int().min(0);
const version = z.int().min(0);

export const MessagingEventItem = z
  .object({
    event: MessageEvent,
    on: z.boolean(),
    /** Moved and cancelled: always on. */
    lockedOn: z.boolean(),
    /** How many wordings take turns. */
    wordings: count,
    /** Messages of this event waiting now: switching it off drops them. */
    waiting: count,
  })
  .meta({ id: 'MessagingEventItem' });
export type MessagingEventItem = z.infer<typeof MessagingEventItem>;

export const MessagingQuietHours = z
  .object({ from: z.string(), to: z.string() })
  .meta({ id: 'MessagingQuietHours' });

export const MessagingEvents = z
  .object({
    items: z.array(MessagingEventItem),
    quiet: MessagingQuietHours,
    whatsapp: WhatsAppStateName,
    version,
  })
  .meta({ id: 'MessagingEvents' });
export type MessagingEvents = z.infer<typeof MessagingEvents>;

export const MessageEventParams = z
  .object({ event: MessageEvent })
  .meta({ id: 'MessageEventParams' });

export const SwitchMessagingEvent = z
  .strictObject({
    commandId: z.uuid(),
    on: z.boolean(),
    /** The list's `version`. */
    expectVersion: version,
  })
  .meta({ id: 'SwitchMessagingEvent' });
export type SwitchMessagingEvent = z.infer<typeof SwitchMessagingEvent>;

export const MessagePlaceholder = z
  .object({ key: MessagePlaceholderKey, required: z.boolean() })
  .meta({ id: 'MessagePlaceholder' });

export const MessageSampleValue = z
  .object({ key: MessagePlaceholderKey, value: z.string() })
  .meta({ id: 'MessageSampleValue' });

export const MessageWordings = z
  .object({
    event: MessageEvent,
    items: z.array(z.string()),
    /** In the order the page offers them; `messageText` puts their values in. */
    placeholders: z.array(MessagePlaceholder),
    original: z.array(z.string()),
    /** Made-up values for the live sample. */
    sample: z.array(MessageSampleValue),
    maxLength: z.int().min(1),
    /** 0 while the clinic uses Shifa's own wordings. */
    version,
  })
  .meta({ id: 'MessageWordings' });
export type MessageWordings = z.infer<typeof MessageWordings>;

/** 400 names the wording at fault by its index (`body.items.1`) and why. */
export const SaveMessageWordings = z
  .strictObject({
    commandId: z.uuid(),
    items: z
      .array(z.string().trim().min(1).max(4000))
      .min(MESSAGE_RULES.wordingsMin)
      .max(MESSAGE_RULES.wordingsMax),
    expectVersion: version,
  })
  .meta({ id: 'SaveMessageWordings' });
export type SaveMessageWordings = z.infer<typeof SaveMessageWordings>;

export const RestoreMessageWordings = z
  .strictObject({ commandId: z.uuid(), expectVersion: version })
  .meta({ id: 'RestoreMessageWordings' });
export type RestoreMessageWordings = z.infer<typeof RestoreMessageWordings>;

/** How a person would hear of the delay: by itself, by a member's hand, or only by a call. */
export const DelayWay = z.enum(['automatic', 'manual', 'call']).meta({ id: 'DelayWay' });
export type DelayWay = z.infer<typeof DelayWay>;

export const DelayPerson = z
  .object({
    appointmentId: z.uuid(),
    /** Null without `messages.send`. */
    name: z.string().nullable(),
    /** The booked time, or a number's expected time. */
    startsAt: Stamp,
    way: DelayWay,
  })
  .meta({ id: 'DelayPerson' });

/** Who would be told of a delay (criteria 7, 54); nothing is written. */
export const DelayAudience = z
  .object({
    total: count,
    automatic: count,
    manual: count,
    call: count,
    people: z.array(DelayPerson),
    /** The message of the first person told, as it would leave; null with nobody to tell. */
    text: z.string().nullable(),
    /** The clinic's switch: off means that nobody is told. */
    eventOn: z.boolean(),
    whatsapp: WhatsAppStateName,
    /** Of these people, how many an earlier delay of this shift already reached. */
    alreadyTold: count,
  })
  .meta({ id: 'DelayAudience' });
export type DelayAudience = z.infer<typeof DelayAudience>;

/** Someone to call: no message reaches them in time, or they stopped messages. */
export const DelayCall = z
  .object({
    appointmentId: z.uuid(),
    name: z.string(),
    /** Null when the chart has none. */
    phone: z.string().nullable(),
    startsAt: Stamp,
  })
  .meta({ id: 'DelayCall' });

/** What `notify` began: nothing here has been sent yet. */
export const DelayTold = z
  .object({ automatic: count, manual: count, call: count, callList: z.array(DelayCall) })
  .meta({ id: 'DelayTold' });
export type DelayTold = z.infer<typeof DelayTold>;

export const messagingEvents = defineContract({
  operationId: 'messagingEvents',
  method: 'GET',
  path: '/messaging/events',
  summary: 'The events patients hear of, and which are on',
  responses: { 200: MessagingEvents, 403: ErrorEnvelope },
});

export const messagingEventSwitch = defineContract({
  operationId: 'messagingEventSwitch',
  method: 'PUT',
  path: '/messaging/events/:event',
  summary: 'Switch an event on or off; off drops what waits',
  request: { params: MessageEventParams, body: SwitchMessagingEvent },
  // 409 `event_locked`, `stale`.
  responses: { 200: MessagingEvents, 403: ErrorEnvelope, 409: ErrorEnvelope },
});

export const messagingWordings = defineContract({
  operationId: 'messagingWordings',
  method: 'GET',
  path: '/messaging/events/:event/wordings',
  summary: 'An event’s wordings, their placeholders and a sample',
  request: { params: MessageEventParams },
  responses: { 200: MessageWordings, 403: ErrorEnvelope },
});

export const messagingWordingsSave = defineContract({
  operationId: 'messagingWordingsSave',
  method: 'PUT',
  path: '/messaging/events/:event/wordings',
  summary: 'Save an event’s wordings',
  request: { params: MessageEventParams, body: SaveMessageWordings },
  // 400 `placeholder_missing`, `link_not_allowed`, `too_long`, `unknown_placeholder`; 409 `stale`.
  responses: { 200: MessageWordings, 403: ErrorEnvelope, 409: ErrorEnvelope },
});

export const messagingWordingsRestore = defineContract({
  operationId: 'messagingWordingsRestore',
  method: 'POST',
  path: '/messaging/events/:event/wordings/restore',
  summary: 'Bring Shifa’s own wordings of an event back',
  request: { params: MessageEventParams, body: RestoreMessageWordings },
  // 409 `stale`.
  responses: { 200: MessageWordings, 403: ErrorEnvelope, 409: ErrorEnvelope },
});
