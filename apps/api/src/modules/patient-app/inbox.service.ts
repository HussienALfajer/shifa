import { Injectable } from '@nestjs/common';
import type { InboxList, InboxUnread, ReadInbox } from '@shifa/contracts';
import type { PatientPrincipal } from '../../access/index.ts';
import { later } from './later.ts';

@Injectable()
export class Inboxes {
  readonly list: (patient: PatientPrincipal, cursor: string | undefined) => Promise<InboxList> =
    later;
  readonly read: (patient: PatientPrincipal, body: ReadInbox) => Promise<InboxUnread> = later;
}
