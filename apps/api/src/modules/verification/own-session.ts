// A route about the person themselves refuses a support session with 403: the super admin is not
// that doctor, whatever the grant lets them read of the clinic (spec A-11a criterion 2).
import { ForbiddenException } from '@nestjs/common';
import type { Principal } from '../../access/index.ts';

export function assertOwnSession({ support }: Principal): void {
  if (support) throw new ForbiddenException();
}
