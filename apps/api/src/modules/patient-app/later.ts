// Temporary, until A-11b-04's services are written: the routes exist, so the clients can be generated.
import { NotImplementedException } from '@nestjs/common';

export const later = (..._of: unknown[]): never => {
  throw new NotImplementedException();
};
