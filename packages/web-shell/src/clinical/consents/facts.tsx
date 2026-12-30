// What a kept consent says beside its paper (slice B-02-10; design/screens/dental-plans/view): of what, who
// signed it and when, before whom, and until when it covers.
import { DescriptionList } from '@shifa/ui';
import { fullDate } from '../../appointments/time.ts';
import { usePlanWords } from '../plans/place.ts';
import { listed } from '../teeth/text.ts';
import type { Consent } from './data.ts';
import type { ConsentsOf } from './place.ts';
import { useConsentsText } from './text.ts';

/** Its patient said no, also where that was cancelled since. */
export const isRefusal = ({ state, signedOn }: Consent) =>
  state === 'refused' || (state === 'cancelled' && signedOn === null);
const isLive = ({ state }: Consent) => state === 'signed' || state === 'on_paper';

export function Facts({ consent, of }: { consent: Consent; of: ConsentsOf }) {
  const text = useConsentsText(of.patient.sex);
  const { at } = usePlanWords(of.patient);
  const { items, signedBy } = consent;
  const signer = (): string | null => {
    if (consent.number === null) return null;
    if (signedBy === null) return text('viewOnPhoto');
    if (signedBy.relation === null) return text('viewPatient');
    const { name, relation } = signedBy;
    return text('viewSignerKin', { name, kin: text(`kin_${relation}`) });
  };
  const who = signer();
  const places = items.flatMap((i) => (i.teeth.length === 0 && i.area === null ? [] : [at(i)]));
  const day = consent.signedOn ?? consent.on;
  const row = (id: string, label: string, value: string | null, dir?: 'rtl') =>
    value === null || value === '' ? [] : [{ id, label, value: <bdi dir={dir}>{value}</bdi> }];
  return (
    <DescriptionList
      aria-label={text('viewPaper')}
      sections={[
        {
          id: 'facts',
          rows: [
            ...row('what', text('viewTreatment'), listed([...new Set(items.map((i) => i.name))])),
            ...row('where', text('viewTooth'), listed(places), 'rtl'),
            ...row('who', text(isRefusal(consent) ? 'viewRefuser' : 'viewSigner'), who),
            ...row('day', text('viewDay'), day === null ? null : fullDate(day)),
            ...row('with', text('viewWith'), consent.presentName),
            ...(consent.presentName === null
              ? row('dentist', text('viewDentist'), consent.dentistName)
              : []),
            ...(isLive(consent)
              ? row(
                  'until',
                  text('viewUntil'),
                  consent.validUntil === null ? text('viewNoLimit') : fullDate(consent.validUntil),
                )
              : []),
          ],
        },
      ]}
    />
  );
}
