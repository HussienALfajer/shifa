// «صفحة العيادة متوقفة الآن» (slice A-11a-03, spec A-11a criterion 43, drawing `A11Clinic` `stopped`).
import type { PublicClinic } from '@shifa/contracts';
import { Callout } from '@shifa/ui/server';
import { phoneIn } from '../lib/say.ts';
import { text } from '../lib/text.ts';
import { Frame } from './frame.tsx';
import { CallButton, Card, H1, LinkButton } from './parts.tsx';

export function StoppedPage({ clinic: { name, phone } }: { clinic: PublicClinic }) {
  return (
    <Frame name={name}>
      <Card>
        <h1 className={H1}>{name}</h1>
        <Callout tone="info" title={text('stoppedTitle')}>
          {phone === null
            ? text('stoppedBodyNoPhone')
            : text('stoppedBody', { phone: phoneIn(phone) })}
        </Callout>
        <div className="flex flex-col gap-2 sm:flex-row">
          <CallButton phone={phone} wide={false} />
          <LinkButton href="/my" icon="calendar">
            {text('mine')}
          </LinkButton>
        </div>
      </Card>
    </Frame>
  );
}
