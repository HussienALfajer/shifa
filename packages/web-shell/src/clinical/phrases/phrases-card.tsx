// «عباراتي» on «حسابي» (slice A-07-11): a doctor's way to their phrases outside a visit.
import { Link } from '@tanstack/react-router';
import { useSignedIn } from '../../account/data.ts';
import { buttonLinkClass } from '../../admin/button-link.tsx';
import { writesNotes } from '../data.ts';
import { Panel } from '../panel.tsx';
import { useClinicalText } from '../text.ts';

export function PhrasesCard() {
  const text = useClinicalText();
  if (!writesNotes(useSignedIn())) return null;
  return (
    <Panel title={text('phrases')} caption={text('phrasesText')}>
      <div>
        <Link to="/account/phrases" className={buttonLinkClass('secondary')}>
          {text('phrasesOpen')}
        </Link>
      </div>
    </Panel>
  );
}
