// What the server read for a booking (slice A-11a-05): the doctor in one branch, as the page shows them.
import type { PublicType } from '@shifa/contracts';

export interface Shop {
  address: string;
  clinic: string;
  phone: string | null;
  doctor: { slug: string; name: string };
  branch: {
    slug: string;
    name: string;
    timeZone: string;
    city: string | null;
    /** «09:00–13:00، 17:00–20:00»; null on a closed day. */
    hoursToday: string | null;
  };
  types: readonly PublicType[];
  privacyVersion: number;
}
