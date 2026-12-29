// «الملاحظة» while it is written (slice A-07-11; `A07Visit` states `opened`, `draft`, `copied`,
// `phrases`, `conflict`, `signRefused`; spec A-07 criteria 6, 31, 32, 34, 41): the sections of the
// visit's own template version, each with the doctor's phrases first, «نفس الزيارة السابقة» with
// its mark and undo, and reception's reason as a hint only. «عباراتي» lists every phrase and keeps
// the selected text as a new one without leaving the visit.
import { answerProblem, renderNote } from '@shifa/clinical-templates/note';
import {
  Menu,
  MenuContent,
  MenuGroup,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  type NotePhrase,
  NoteSection,
  useToast,
} from '@shifa/ui';
import { useNavigate } from '@tanstack/react-router';
import { Fragment, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { useIsPhone } from '../../auth/media.ts';
import { useShell } from '../../providers.tsx';
import { clinicalResult, type PhraseBook, usePhrases, type Visit } from '../data.ts';
import { Panel } from '../panel.tsx';
import { shortName } from '../phrases/names.ts';
import { KeepPhraseDialog } from '../phrases/phrase-form.tsx';
import { TEETH_SECTION } from '../teeth/use-teeth-note.ts';
import { dateOn, sectionTitle, useClinicalText } from '../text.ts';
import { SectionConflict } from './conflict.tsx';
import { insertPhrase } from './insert.ts';
import type { NoteDraft, NoteSaver, NoteView } from './note-saver.ts';

/** Chips under a section; the rest of the doctor's own are in «عباراتي». */
const CHIPS = 8;
/** Never copied from an earlier visit (criterion 34). */
const COMPLAINT = 'chief_complaint';
const PLAN = 'plan';

function chipsOf(book: PhraseBook | undefined, linkId: string): NotePhrase[] {
  const section = book?.sections.find((s) => s.linkId === linkId);
  if (!section) return [];
  return [
    ...section.mine.slice(0, CHIPS).map((p) => ({ id: p.id, label: shortName(p), mine: true })),
    ...section.platform
      .filter((p) => !p.hidden)
      .slice(0, CHIPS)
      .map((p) => ({ id: p.id, label: shortName({ label: null, text: p.text }) })),
  ];
}

/** The section texts on the page, and which one was written in last. */
function useTexts() {
  const nodes = useRef(new Map<string, HTMLTextAreaElement>());
  const last = useRef<string | null>(null);
  const refs = useRef(new Map<string, (node: HTMLTextAreaElement | null) => void>());
  const refOf = useCallback((linkId: string) => {
    let ref = refs.current.get(linkId);
    if (!ref) {
      ref = (node) => {
        if (node === null || nodes.current.get(linkId) === node) return;
        nodes.current.set(linkId, node);
        node.addEventListener('focus', () => {
          last.current = linkId;
        });
      };
      refs.current.set(linkId, ref);
    }
    return ref;
  }, []);
  const selection = (linkId: string) => {
    const node = nodes.current.get(linkId);
    return node && last.current === linkId
      ? { start: node.selectionStart, end: node.selectionEnd }
      : null;
  };
  const selected = (): { linkId: string; text: string } | null => {
    const linkId = last.current;
    const node = linkId === null ? undefined : nodes.current.get(linkId);
    if (linkId === null || !node?.isConnected) return null;
    const text = node.value.slice(node.selectionStart, node.selectionEnd).trim();
    return text === '' ? null : { linkId, text };
  };
  const placeCaret = (linkId: string, caret: number) => {
    // After React wrote the new value, which moves the caret to the end.
    setTimeout(() => {
      nodes.current.get(linkId)?.setSelectionRange(caret, caret);
    }, 0);
  };
  const focus = useCallback((linkId: string) => {
    nodes.current.get(linkId)?.focus();
  }, []);
  return { refOf, selection, selected, placeCaret, focus };
}

export function NoteCard({
  tenantId,
  visit,
  saver,
  view,
  online,
  locked,
  copying,
  onCopying,
  complaintError,
  planAction,
  teethAction,
}: {
  tenantId: string;
  visit: Visit;
  saver: NoteSaver;
  view: NoteView;
  online: boolean;
  /** Being signed: what is on the screen is what is signed. */
  locked: boolean;
  /** An earlier text is on its way; the visit is not signed before it is seen. */
  copying: boolean;
  onCopying: (copying: boolean) => void;
  /** Under the chief complaint after a refused signing. */
  complaintError: string | null;
  /** «باقة», under the plan. */
  planAction: ReactNode;
  /** The lines of the teeth, under the section they go to. */
  teethAction: ReactNode;
}) {
  const text = useClinicalText();
  const { shell } = useShell();
  const toast = useToast();
  const phrases = usePhrases(tenantId, true);
  const texts = useTexts();
  const [none, setNone] = useState<ReadonlySet<string>>(new Set());
  const [keeping, setKeeping] = useState<{ linkId: string; text: string } | null>(null);
  const book = phrases.data;
  const limits = new Map(
    renderNote({ template: visit.template, answers: [] }).map((s) => [s.linkId, s.maxLength]),
  );
  const canCopy = visit.allowed.includes('copy_previous');
  const { focus } = texts;
  useEffect(() => {
    if (complaintError !== null) focus(COMPLAINT);
  }, [complaintError, focus]);

  const use = (draft: NoteDraft, id: string, at: { start: number; end: number }) => {
    const section = book?.sections.find((s) => s.linkId === draft.linkId);
    const own = section?.mine.find((p) => p.id === id);
    const phrase = own ?? section?.platform.find((p) => p.id === id);
    if (!phrase) return;
    const max = limits.get(draft.linkId) ?? 0;
    const next = insertPhrase(draft.text, at, phrase.text, max);
    if (next === null || answerProblem(visit.template, draft.linkId, next.text) !== null) {
      toast.show({ type: 'warning', title: text('tooLong') });
      return;
    }
    saver.edit(draft.linkId, next.text);
    texts.placeCaret(draft.linkId, next.caret);
    // Counted for the order «الأكثر استعمالًا»: a lost count is no one's loss.
    if (own)
      void clinicalResult(() =>
        shell.api.POST('/me/phrases/{id}/used', {
          params: { path: { id } },
          body: { commandId: crypto.randomUUID() },
        }),
      );
  };

  const copy = async (linkId: string) => {
    onCopying(true);
    const result = await clinicalResult(() =>
      shell.api.GET('/clinical/visits/{id}/previous-section/{linkId}', {
        params: { path: { id: visit.id, linkId } },
      }),
    );
    onCopying(false);
    if (result.kind === 'ok') {
      saver.copy(linkId, result.value.text, result.value.copiedFrom);
      return;
    }
    if (result.kind === 'refused' && result.code === 'no_previous') {
      setNone((all) => new Set([...all, linkId]));
      toast.show({ title: text('copyNone', { section: sectionTitle(text, linkId) }) });
      return;
    }
    toast.show({ type: 'error', title: text('copyFailed') });
  };

  return (
    <Panel
      data-testid="visit-note"
      title={text('note')}
      caption={text('noteTemplate', { version: visit.template.version })}
      action={
        <PhrasesMenu
          book={book}
          failed={phrases.isError}
          selected={texts.selected}
          onKeep={setKeeping}
          onUse={(linkId, id) => {
            const draft = view.sections.find((s) => s.linkId === linkId);
            if (locked || draft?.conflict !== null) return;
            const end = { start: draft.text.length, end: draft.text.length };
            use(draft, id, texts.selection(linkId) ?? end);
          }}
        />
      }
    >
      <div className="flex flex-col">
        {view.sections.map((draft) => {
          const { linkId, copiedFrom, conflict } = draft;
          if (conflict !== null)
            return (
              <SectionConflict
                key={linkId}
                visit={visit}
                linkId={linkId}
                mine={draft.text}
                server={conflict}
                onKeepMine={() => {
                  saver.keepMine(linkId);
                }}
                onKeepServer={() => {
                  saver.keepServer(linkId);
                }}
              />
            );
          const complaint = linkId === COMPLAINT;
          return (
            <Fragment key={linkId}>
              <NoteSection
                title={sectionTitle(text, linkId)}
                // Signing asks for the complaint or a diagnosis, not for both.
                required={complaint && visit.diagnoses.length === 0}
                value={draft.text}
                textareaRef={texts.refOf(linkId)}
                maxLength={limits.get(linkId)}
                onValueChange={(value) => {
                  saver.edit(linkId, value);
                }}
                phrases={chipsOf(book, linkId)}
                onPhrase={(id, at) => {
                  use(draft, id, at);
                }}
                {...(complaint && visit.reasonForVisit !== null
                  ? { hint: text('reasonHint', { reason: visit.reasonForVisit }) }
                  : {})}
                {...(complaint && complaintError !== null ? { error: complaintError } : {})}
                disabled={locked}
                copyDisabled={!online || copying}
                {...(canCopy && !complaint && !none.has(linkId)
                  ? {
                      onCopyPrevious: () => {
                        void copy(linkId);
                      },
                    }
                  : {})}
                {...(copiedFrom === null
                  ? {}
                  : {
                      copied: {
                        text: text('copiedFrom', {
                          date: dateOn(copiedFrom.signedAt, visit.timeZone),
                          name: copiedFrom.doctorName,
                        }),
                        ...(draft.beforeCopy === null
                          ? {}
                          : {
                              onUndo: () => {
                                saver.undoCopy(linkId);
                              },
                            }),
                      },
                    })}
              />
              {linkId === PLAN && <div className="pb-4">{planAction}</div>}
              {linkId === TEETH_SECTION && teethAction}
            </Fragment>
          );
        })}
      </div>
      {keeping && (
        <KeepPhraseDialog
          tenantId={tenantId}
          book={book}
          start={{ linkId: keeping.linkId, label: '', text: keeping.text }}
          onClose={() => {
            setKeeping(null);
          }}
        />
      )}
    </Panel>
  );
}

const KEEP = 'keep';
const MANAGE = 'manage';

function PhrasesMenu({
  book,
  failed,
  selected,
  onKeep,
  onUse,
}: {
  book: PhraseBook | undefined;
  failed: boolean;
  selected: () => { linkId: string; text: string } | null;
  onKeep: (kept: { linkId: string; text: string }) => void;
  onUse: (linkId: string, id: string) => void;
}) {
  const text = useClinicalText();
  const phone = useIsPhone();
  const navigate = useNavigate();
  // Read when the menu opens: the text keeps its selection while the menu has the focus.
  const [picked, setPicked] = useState<{ linkId: string; text: string } | null>(null);
  const groups = (book?.sections ?? []).filter((s) => s.mine.length > 0);
  return (
    <Menu
      presentation={phone ? 'sheet' : 'popover'}
      onOpenChange={(open) => {
        if (open) setPicked(selected());
      }}
      onAction={(value) => {
        if (value === KEEP) {
          if (picked) onKeep(picked);
          return;
        }
        if (value === MANAGE) {
          void navigate({ to: '/account/phrases' });
          return;
        }
        const group = groups.find((s) => s.mine.some((p) => p.id === value));
        if (group) onUse(group.linkId, value);
      }}
    >
      <MenuTrigger variant="ghost" size="sm" icon="pencil">
        {text('phrases')}
      </MenuTrigger>
      <MenuContent title={text('phrases')} closeLabel={text('close')}>
        <MenuItem
          value={KEEP}
          icon="plus"
          disabled={picked === null}
          {...(picked === null ? { hint: text('phrasesKeepHint') } : {})}
        >
          {text('phrasesKeep')}
        </MenuItem>
        <MenuItem value={MANAGE} icon="pencil" {...(failed ? { hint: text('phrasesFailed') } : {})}>
          {text('phrasesManage')}
        </MenuItem>
        {groups.length > 0 && <MenuSeparator />}
        {groups.map((section) => (
          <MenuGroup key={section.linkId} label={sectionTitle(text, section.linkId)}>
            {section.mine.map((phrase) => (
              <MenuItem key={phrase.id} value={phrase.id}>
                {shortName(phrase)}
              </MenuItem>
            ))}
          </MenuGroup>
        ))}
      </MenuContent>
    </Menu>
  );
}
