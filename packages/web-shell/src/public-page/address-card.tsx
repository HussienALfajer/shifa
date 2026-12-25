// «عنوان الصفحة» (slice A-11a-03; `A11PublicPage`, approved 2026-12-24; spec A-11a criteria 7, 42, 43):
// before the first publishing the owner chooses the name and publishes; after it the address is only
// copied and opened.
import {
  addressProblem,
  PUBLIC_RULES,
  type PublicPage,
  publicPageUrl,
  publicSiteSuffix,
} from '@shifa/contracts';
import { Button, cn, Input, ToggleChip } from '@shifa/ui';
import { useState } from 'react';
import { buttonLinkClass } from '../admin/button-link.tsx';
import { Panel } from '../clinical/panel.tsx';
import { useShell } from '../providers.tsx';
import { isReady } from './check-list.tsx';
import { Confirm } from './confirm.tsx';
import type { PageWrite } from './data.ts';
import { usePublicPageText } from './text.ts';
import type { Address } from './use-address.ts';

const SMALL =
  'min-h-(--shifa-size-control-sm) pointer-coarse:min-h-(--shifa-size-control-md) text-data';

/** Copies, and says so on the button for a moment. */
function CopyButton({ value }: { value: string }) {
  const text = usePublicPageText();
  const [said, setSaid] = useState<'copy' | 'copied' | 'copyFailed'>('copy');
  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        startIcon={said === 'copied' ? 'check' : 'copy'}
        onClick={() => {
          navigator.clipboard
            .writeText(value)
            .then(
              () => {
                setSaid('copied');
              },
              () => {
                setSaid('copyFailed');
              },
            )
            .finally(() => {
              setTimeout(() => {
                setSaid('copy');
              }, 2500);
            });
        }}
      >
        {text(said)}
      </Button>
      <span role="status" className="sr-only">
        {said === 'copy' ? '' : text(said)}
      </span>
    </>
  );
}

function LiveAddress({ page, address }: { page: PublicPage; address: string }) {
  const text = usePublicPageText();
  const url = publicPageUrl(page.site, address);
  return (
    <Panel title={text('addressTitle')} caption={text('addressFixed')}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <strong dir="ltr" className="min-w-0 text-data leading-body font-semibold break-all">
          {`${address}${publicSiteSuffix(page.site)}`}
        </strong>
        <div className="flex flex-wrap items-center gap-2">
          <CopyButton value={url} />
          <a
            href={url}
            target="_blank"
            rel="noopener"
            className={cn(buttonLinkClass('secondary'), SMALL)}
          >
            {text('openPage')}
          </a>
        </div>
      </div>
    </Panel>
  );
}

const RULE = { min: PUBLIC_RULES.addressMin, max: PUBLIC_RULES.addressMax };

export function AddressField({ name, disabled }: { name: Address; disabled: boolean }) {
  const text = usePublicPageText();
  const { state } = name;
  const error =
    state === 'shape'
      ? text('addressRule', RULE)
      : state === 'taken'
        ? text('addressTaken')
        : state === 'reserved'
          ? text('addressReserved')
          : undefined;
  const hint =
    state === 'free'
      ? text('addressFree')
      : state === 'checking'
        ? text('addressChecking')
        : state === 'unknown'
          ? text('addressUnchecked')
          : text('addressRule', RULE);
  return (
    <Input
      label={text('addressLabel')}
      dir="ltr"
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      autoComplete="off"
      maxLength={60}
      value={name.typed}
      onValueChange={name.type}
      error={error}
      hint={error === undefined ? hint : undefined}
      disabled={disabled}
    />
  );
}

function ChooseAddress({
  page,
  write,
  locked,
  name,
  onPublished,
}: {
  page: PublicPage;
  write: PageWrite;
  locked: boolean;
  name: Address;
  onPublished: () => void;
}) {
  const text = usePublicPageText();
  const { shell } = useShell();
  const [asking, setAsking] = useState(false);
  const missing = page.checks.some((c) => !c.ok);
  const { address, state } = name;
  const chosen = state === 'free' || state === 'unknown';
  const whole = `${address === '' ? '…' : address}${publicSiteSuffix(page.site)}`;
  const doctors = page.doctors.filter((d) => isReady(d.listing)).length;

  const publish = async () => {
    const result = await write.send('publish', [page.version, address], (commandId) =>
      shell.api.POST('/public-page/publish', {
        body: { commandId, expectVersion: page.version, address },
      }),
    );
    if (result.kind === 'noAnswer') return;
    setAsking(false);
    if (result.kind === 'ok') {
      onPublished();
      return;
    }
    const reason = result.error.details?.find((d) => d.path === 'body.address');
    if (result.code === 'address_taken' || reason !== undefined) {
      // Said by the field: nothing else on the page changed.
      write.clear();
      if (addressProblem(address) === null) name.taken();
    }
  };

  return (
    <Panel title={text('addressTitle')} caption={text('addressOnce')}>
      <AddressField name={name} disabled={locked} />
      <p className="m-0 flex flex-wrap items-center gap-2 text-caption leading-body text-text-muted">
        {text('addressWillBe')}
        <strong dir="ltr" className="text-data font-semibold break-all text-text-default">
          {whole}
        </strong>
      </p>
      {name.near.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-caption leading-body text-text-muted">
            {text('addressSuggest')}
          </span>
          {name.near.map((near) => (
            <ToggleChip
              key={near}
              disabled={locked}
              onClick={() => {
                name.type(near);
              }}
            >
              <bdi dir="ltr">{near}</bdi>
            </ToggleChip>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="primary"
          disabled={locked || missing || !chosen}
          onClick={() => {
            write.clear();
            setAsking(true);
          }}
        >
          {text('publish')}
        </Button>
        {missing && (
          <span className="text-caption leading-body text-text-muted">{text('publishFirst')}</span>
        )}
      </div>
      {asking && (
        <Confirm
          title={text('publishAskTitle')}
          about={<bdi dir="ltr">{whole}</bdi>}
          action={text('publishGo')}
          busy={write.busy === 'publish'}
          refused={write.refused}
          onGo={() => void publish()}
          onClose={() => {
            setAsking(false);
            write.clear();
          }}
        >
          {text('publishAskText', { count: doctors })}
        </Confirm>
      )}
    </Panel>
  );
}

export function AddressCard(props: {
  page: PublicPage;
  write: PageWrite;
  locked: boolean;
  name: Address;
  onPublished: () => void;
}) {
  const { page } = props;
  return page.address === null ? (
    <ChooseAddress {...props} />
  ) : (
    <LiveAddress page={page} address={page.address} />
  );
}
