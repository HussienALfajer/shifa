import { Injectable } from '@nestjs/common';
import type {
  AppLinks,
  EndAppLink,
  LinkAppAttempt,
  RecordAppConsent,
  StopAppFile,
} from '@shifa/contracts';
import type { RequestScope } from '../../access/index.ts';
import { later } from './later.ts';

export interface LinkWho {
  scope: RequestScope;
  roles: readonly string[];
  sees: 'card' | 'count' | 'linked';
  requestId: string;
}
interface Of {
  id: string;
  linkId: string;
}

@Injectable()
export class AppLinksService {
  readonly read: (who: LinkWho, id: string) => Promise<AppLinks> = later;
  readonly linkAttempt: (who: LinkWho, id: string, b: LinkAppAttempt) => Promise<AppLinks> = later;
  readonly consent: (who: LinkWho, of: Of, b: RecordAppConsent) => Promise<AppLinks> = later;
  readonly stopFile: (who: LinkWho, of: Of, b: StopAppFile) => Promise<AppLinks> = later;
  readonly end: (who: LinkWho, of: Of, b: EndAppLink) => Promise<AppLinks> = later;
}
