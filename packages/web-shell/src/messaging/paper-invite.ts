// The invitation a ticket or a receipt prints for who never wrote to the clinic (slice A-09-06; spec
// A-09 criterion 42). The server, or the device's stored patient, says whether the paper carries it.
import type { Schemas } from '@shifa/api-client-ts';
import type { TicketProps } from '@shifa/ui';
import { nationalPhone } from '../patients/format.ts';

export const paperInvite = (
  invite: Schemas['OptInInvite'] | null | undefined,
): TicketProps['optIn'] => (invite ? { ...invite, phone: nationalPhone(invite.phone) } : undefined);
