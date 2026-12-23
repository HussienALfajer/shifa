// «عباراتي» at `/account/phrases` (slice A-07-11; drawing `A07Phrases`; spec A-07 criteria 6, 41):
// the doctor's own phrases by section of the visit note, in the order they show in a visit or by
// use, with search, a new one, a change, a deletion that can be undone for ten seconds; and the
// platform's, each hidden from or shown in one's own suggestions. The phrases are the person's in
// every clinic. Only a doctor who writes notes has them.
import { Button, Card, CardBody, EmptyState, SkeletonGroup, SkeletonText } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { AppFrame } from '../../account/app-frame.tsx';
import { useSignedIn } from '../../account/data.ts';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { Crumbs } from '../crumbs.tsx';
import { type PhraseBook, usePhrases, writesNotes } from '../data.ts';
import { useClinicalText } from '../text.ts';
import { PhraseSections } from './phrase-sections.tsx';

export function PhrasesPage() {
  const text = useClinicalText();
  const session = useSignedIn();
  const online = useOnline();
  const tenantId = session?.tenantId ?? '';
  const mine = writesNotes(session);
  const phrases = usePhrases(tenantId, mine);
  // Held here, so the page's own button opens the form in the section below.
  const [adding, setAdding] = useState(false);
  const book: PhraseBook | undefined = phrases.data;

  let body;
  if (session !== undefined && !mine)
    body = (
      <Card>
        <CardBody>
          <EmptyState
            icon="info"
            headingLevel={2}
            title={text('phrasesDoctorsTitle')}
            description={text('phrasesDoctorsText')}
          />
        </CardBody>
      </Card>
    );
  else if (book)
    body = (
      <PhraseSections
        tenantId={tenantId}
        book={book}
        online={online}
        adding={adding}
        onAdding={setAdding}
      />
    );
  else if (phrases.isError)
    body = (
      <Card>
        <CardBody>
          <EmptyState
            icon="warning"
            headingLevel={2}
            title={text('phrasesFailed')}
            description={text('phrasesFailedText')}
            actions={
              <Button variant="primary" onClick={() => void phrases.refetch()}>
                {text('retry')}
              </Button>
            }
          />
        </CardBody>
      </Card>
    );
  else
    body = (
      <Card>
        <CardBody>
          <SkeletonGroup label={text('phrasesLoading')}>
            <SkeletonText lines={6} />
          </SkeletonGroup>
        </CardBody>
      </Card>
    );

  return (
    <AppFrame current="account" title="" description="">
      <Crumbs
        items={[
          <Link key="account" to="/account">
            {text('myAccount')}
          </Link>,
          text('phrases'),
        ]}
      />
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex min-w-0 flex-1 basis-(--shifa-width-60) flex-col gap-1">
          <h1 className="m-0 text-heading-md leading-heading font-semibold">{text('phrases')}</h1>
          <p className="m-0 text-data leading-body text-text-muted">{text('phrasesText')}</p>
        </div>
        {book && (
          <Button
            variant="primary"
            startIcon="plus"
            disabled={!online}
            onClick={() => {
              setAdding(true);
            }}
          >
            {text('phraseNew')}
          </Button>
        )}
      </div>
      {body}
    </AppFrame>
  );
}
