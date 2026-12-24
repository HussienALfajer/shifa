// Isolation cases of the messaging tables (A-09-02). messaging_stop is read-only for shifa_app: the
// runner seeds it as the owner inside each tenant's context and expects every write refused.
import { eq } from 'drizzle-orm';
import {
  messagingDaily,
  messagingStop,
  verifiedPhone,
  whatsappOptIn,
  whatsappRiskAcceptance,
  whatsappSeen,
  whatsappSession,
  whatsappTest,
} from '../../../src/index.ts';
import { fixtureId, syntheticPhones } from '../../../test-harness/index.ts';
import { defineIsolationCase } from '../define.ts';

const [NUMBER = '', PHONE = ''] = syntheticPhones(9021, 2);
const AT = new Date('2026-12-24T10:00:00Z');
const USER = fixtureId('messaging isolation user');
const COMMAND = fixtureId('messaging isolation command');
const HASH = 'a'.repeat(64);

export const whatsappSessionCase = defineIsolationCase({
  table: 'whatsapp_session',
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(whatsappSession).values({
      tenantId,
      numberE164: NUMBER,
      status: 'linked',
      linkedAt: AT,
      linkedBy: USER,
    });
  },
  paths: { 'the clinic’s session': (tx) => tx.select().from(whatsappSession) },
});

export const whatsappRiskAcceptanceCase = defineIsolationCase({
  table: 'whatsapp_risk_acceptance',
  seed: async (tx, tenantId) => {
    await tx
      .insert(whatsappRiskAcceptance)
      .values({ tenantId, riskVersion: 1, acceptedBy: USER, commandId: COMMAND });
  },
  paths: { 'the clinic’s acceptances': (tx) => tx.select().from(whatsappRiskAcceptance) },
});

export const whatsappOptInCase = defineIsolationCase({
  table: 'whatsapp_opt_in',
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(whatsappOptIn).values({
      tenantId,
      numberE164: NUMBER,
      phoneE164: PHONE,
      state: 'on',
      stateAt: AT,
      firstAt: AT,
      lastInboundAt: AT,
    });
  },
  paths: {
    'one phone': (tx) => tx.select().from(whatsappOptIn).where(eq(whatsappOptIn.phoneE164, PHONE)),
  },
});

export const verifiedPhoneCase = defineIsolationCase({
  table: 'verified_phone',
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(verifiedPhone).values({
      tenantId,
      phoneE164: PHONE,
      verifiedAt: AT,
      verifiedBy: USER,
      claimId: COMMAND,
    });
  },
  paths: {
    'one phone': (tx) => tx.select().from(verifiedPhone).where(eq(verifiedPhone.phoneE164, PHONE)),
  },
});

export const whatsappTestCase = defineIsolationCase({
  table: 'whatsapp_test',
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx
      .insert(whatsappTest)
      .values({ tenantId, commandId: COMMAND, userId: USER, phoneE164: PHONE });
  },
  paths: { 'the clinic’s trials': (tx) => tx.select().from(whatsappTest) },
});

export const whatsappSeenCase = defineIsolationCase({
  table: 'whatsapp_seen',
  withoutPrivilege: ['update'],
  seed: async (tx, tenantId) => {
    await tx.insert(whatsappSeen).values({ tenantId, eventHash: HASH });
  },
  paths: { 'handled events': (tx) => tx.select().from(whatsappSeen) },
});

export const messagingDailyCase = defineIsolationCase({
  table: 'messaging_daily',
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(messagingDaily).values({ tenantId, day: '2026-12-24', hidden: 1 });
  },
  paths: { 'the clinic’s days': (tx) => tx.select().from(messagingDaily) },
});

export const messagingStopCase = defineIsolationCase({
  table: 'messaging_stop',
  seed: async (tx, tenantId) => {
    await tx
      .insert(messagingStop)
      .values({ tenantId, stopped: true, reason: 'تجربة العزل', commandId: COMMAND });
  },
  paths: { 'the clinic’s stop': (tx) => tx.select().from(messagingStop) },
});
