// «أجهزتي» and this phone's notifications (spec A-11b criteria 2, 30, 43, 58, 59, 62, 63; slice
// A-11b-04; the screen contract's `A11bNotify` and `A11bSettings`). A device is one session of the app.
// The address push goes to is a secret: it is sent here and never answered or logged.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';

const Stamp = z.iso.datetime();
/** Printable, without control, format or line-separator characters. */
const short = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .regex(/^[^\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+$/u);

export const DevicePermission = z
  .enum(['granted', 'denied', 'not_asked'])
  .meta({ id: 'DevicePermission' });
/** The importance of the channel «مواعيد» in the phone's settings. */
export const DeviceChannel = z
  .enum(['high', 'default', 'low', 'none'])
  .meta({ id: 'DeviceChannel' });
export const DeviceBattery = z
  .enum(['free', 'restricted', 'unknown'])
  .meta({ id: 'DeviceBattery' });

export const SaveDevice = z
  .strictObject({
    /** Null: push does not reach this phone. */
    pushToken: short(4096).nullable(),
    permission: DevicePermission,
    channel: DeviceChannel,
    battery: DeviceBattery,
    brand: short(40).nullable(),
    model: short(80).nullable(),
    /** The Android API level. */
    sdk: z.int().min(1).max(1000).nullable(),
    appVersion: short(20),
    /** The silent notification that follows the live turn. */
    liveTurn: z.boolean(),
    /** «متى أنطلق؟». */
    leaveNow: z.boolean(),
  })
  .meta({ id: 'SaveDevice' });
export type SaveDevice = z.infer<typeof SaveDevice>;

export const ThisDevice = z
  .object({
    id: z.uuid(),
    permission: DevicePermission,
    channel: DeviceChannel,
    battery: DeviceBattery,
    liveTurn: z.boolean(),
    leaveNow: z.boolean(),
    /** Push can reach it: a token, and nothing switched off. */
    reachable: z.boolean(),
    lastReceiptAt: Stamp.nullable(),
  })
  .meta({ id: 'ThisDevice' });
export type ThisDevice = z.infer<typeof ThisDevice>;

export const MyDevice = z
  .object({
    id: z.uuid(),
    /** As the phone names itself; null when it did not. */
    model: z.string().nullable(),
    lastUsedAt: Stamp,
    current: z.boolean(),
  })
  .meta({ id: 'MyDevice' });
export type MyDevice = z.infer<typeof MyDevice>;
export const MyDeviceList = z.object({ items: z.array(MyDevice) }).meta({ id: 'MyDeviceList' });
export type MyDeviceList = z.infer<typeof MyDeviceList>;
export const MyDeviceParams = z.object({ id: z.uuid() }).meta({ id: 'MyDeviceParams' });

/** `messageId`: comes with the notification, and back in the receipt. */
export const TestPush = z.object({ sentAt: Stamp, messageId: z.uuid() }).meta({ id: 'TestPush' });
export type TestPush = z.infer<typeof TestPush>;
export const PushReceipts = z
  .strictObject({ messageIds: z.array(z.uuid()).min(1).max(50) })
  .meta({ id: 'PushReceipts' });
export type PushReceipts = z.infer<typeof PushReceipts>;

export const patientDevices = defineContract({
  operationId: 'patientDevices',
  method: 'GET',
  path: '/patient/devices',
  summary: 'The phones and browsers this account is open on',
  responses: { 200: MyDeviceList },
});

export const patientDeviceEnd = defineContract({
  operationId: 'patientDeviceEnd',
  method: 'DELETE',
  path: '/patient/devices/:id',
  summary: 'End a device: its next request answers 401 `session_ended`',
  request: { params: MyDeviceParams },
  responses: { 200: MyDeviceList, 404: ErrorEnvelope },
});

export const patientDeviceSave = defineContract({
  operationId: 'patientDeviceSave',
  method: 'PUT',
  path: '/patient/devices/current',
  summary: 'What this phone allows, and where push reaches it',
  request: { body: SaveDevice },
  // 404: a browser is no device.
  responses: { 200: ThisDevice, 404: ErrorEnvelope },
});

export const patientDeviceTest = defineContract({
  operationId: 'patientDeviceTest',
  method: 'POST',
  path: '/patient/devices/current/test',
  summary: '«جرّب إشعارًا»: one test notification to this phone',
  // 409 `push_off`; 503: the push service does not answer.
  responses: {
    200: TestPush,
    404: ErrorEnvelope,
    409: ErrorEnvelope,
    429: ErrorEnvelope,
    503: ErrorEnvelope,
  },
});

export const patientPushReceipts = defineContract({
  operationId: 'patientPushReceipts',
  method: 'POST',
  path: '/patient/devices/receipts',
  summary: 'Which notifications reached this phone; an unknown id is passed over',
  request: { body: PushReceipts },
  responses: { 204: null },
});
