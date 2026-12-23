// What a clinical template is (CLN-28, CLN-29; spec A-07 criterion 5): a canonical `url` that
// never changes and a whole version number; a published version is immutable (test/freeze.ts keeps
// its content hash). A section is named by its `linkId`, whose meaning is fixed for ever in
// LINK_IDS: a new meaning takes a new linkId, a new content a new version.

export interface TemplateSection {
  readonly linkId: string;
  /** The longest answer, in characters. */
  readonly maxLength: number;
}

export interface TemplateDefinition {
  readonly url: string;
  readonly version: number;
  /** In the order the screen draws them. */
  readonly sections: readonly TemplateSection[];
}

/** The exact version a response was saved under. */
export interface TemplateRef {
  readonly url: string;
  readonly version: number;
}

export class TemplateError extends Error {
  override name = 'TemplateError';
}

/** `url|version`, as a response stores it. */
export const templateRef = ({ url, version }: TemplateRef): string => `${url}|${String(version)}`;

const REF = /^([^|\s]+)\|([1-9]\d{0,8})$/;

/** The template of `url|version`, or null when it is not one. */
export function parseTemplateRef(text: string): TemplateRef | null {
  const [, url, version] = REF.exec(text) ?? [];
  return url !== undefined && version !== undefined ? { url, version: Number(version) } : null;
}
