// What another manager saved meanwhile (slice A-08-08; `A08Branding`, state `stale`; spec A-08 criterion
// 51): a field both changed shows both values, and one is chosen before anything is saved.
import type { PrintingKey } from '@shifa/i18n';
import { Button, Card } from '@shifa/ui';
import { type Draft, valueAt } from './branding-draft.ts';
import type { PrintSettings } from './data.ts';
import { type PrintingText, usePrintingText } from './text.ts';

const FIELD: Readonly<Record<string, PrintingKey>> = {
  printedName: 'printedName',
  secondLine: 'secondLine',
  footer: 'footer',
  showAddress: 'showAddress',
  showPhones: 'showPhones',
  logo: 'logo',
  paper: 'paper',
  header: 'header',
  topMm: 'topMm',
  bottomMm: 'bottomMm',
  text: 'textSize',
  fileNumber: 'fileNumber',
};
const CHOICE: Readonly<Record<string, PrintingKey>> = {
  system: 'headerSystem',
  preprinted: 'headerPreprinted',
  right: 'logoRight',
  centre: 'logoCentre',
  none: 'logoNone',
  normal: 'textNormal',
  large: 'textLarge',
};

function fieldWords(text: PrintingText, page: PrintSettings, path: string): string {
  const [group = '', key = '', last = ''] = path.split('.');
  if (group === 'branding') return text(FIELD[key] ?? 'logo');
  const field = text(
    group === 'layouts' && last === 'logo' ? 'logoPlace' : (FIELD[last] ?? 'paper'),
  );
  const section =
    group === 'layouts'
      ? text(key === 'report' ? 'tabReport' : 'tabPrescription')
      : (page.branches.find((b) => b.id === key)?.name ?? '');
  return `${section}: ${field}`;
}

function valueWords(text: PrintingText, path: string, value: Draft[string] | undefined): string {
  if (path === 'branding.logo') return text(value === null ? 'valueNoPicture' : 'valuePicture');
  if (typeof value === 'boolean') return text(value ? 'valueYes' : 'valueNo');
  if (typeof value === 'number') return text('valueMm', { mm: String(value) });
  if (typeof value !== 'string' || value.trim() === '') return text('valueNone');
  if (path.endsWith('.paper')) return value.toUpperCase();
  const choice = path.startsWith('layouts.') ? CHOICE[value] : undefined;
  return choice === undefined ? value : text(choice);
}

export interface Who {
  name: string | null;
  time: string | null;
}

export function Conflicts({
  page,
  draft,
  paths,
  who: { name, time },
  onMine,
  onTheirs,
}: {
  /** As the other left it. */
  page: PrintSettings;
  draft: Draft;
  paths: readonly string[];
  who: Who;
  onMine: (path: string) => void;
  onTheirs: (path: string) => void;
}) {
  const text = usePrintingText();
  return paths.map((path) => {
    const field = fieldWords(text, page, path);
    return (
      <Card key={path}>
        <section
          role="alert"
          data-testid="conflict"
          className="flex flex-col gap-3 p-(--shifa-card-padding)"
        >
          <b className="text-body leading-heading">
            {name === null || time === null
              ? text('conflictNoName', { field })
              : text('conflict', { name, field, time })}
          </b>
          <dl className="m-0 flex flex-col gap-1 text-data leading-body">
            {(
              [
                ['theirs', valueAt(page, path)],
                ['mine', draft[path]],
              ] as const
            ).map(([whose, value]) => (
              <div key={whose} className="flex flex-wrap gap-1">
                <dt className="text-text-muted">{text(whose)}</dt>
                <dd className="m-0 break-words">
                  <bdi>{valueWords(text, path, value)}</bdi>
                </dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              aria-label={`${text('keepMine')}: ${field}`}
              onClick={() => {
                onMine(path);
              }}
            >
              {text('keepMine')}
            </Button>
            <Button
              variant="secondary"
              aria-label={`${text('takeTheirs')}: ${field}`}
              onClick={() => {
                onTheirs(path);
              }}
            >
              {text('takeTheirs')}
            </Button>
          </div>
        </section>
      </Card>
    );
  });
}
