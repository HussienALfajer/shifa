// The writes of «عباراتي» (slice A-07-11; the screen contract's «عباراتي» rows), drawn into the held
// list at once and read again after. Orders go one after another, so the last press is the order
// kept.
import { useToast } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { useShell } from '../../providers.tsx';
import {
  clinicalResult,
  type DoctorPhrase,
  type PhraseBook,
  type PhraseSection,
  type PlatformPhrase,
  phrasesKey,
} from '../data.ts';
import { useClinicalText } from '../text.ts';
import { shortName } from './names.ts';

/** How long the server gives a phrase back (`PHRASE_RULES.undoSeconds`). */
const UNDO_MS = 10_000;

export function usePhraseWrites(tenantId: string) {
  const text = useClinicalText();
  const toast = useToast();
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const last = useRef<Promise<void>>(Promise.resolve());
  const key = phrasesKey(tenantId);
  const reread = () => queryClient.invalidateQueries({ queryKey: key });
  const draw = async (change: (section: PhraseSection) => PhraseSection) => {
    // A read on its way would draw the list as it was.
    await queryClient.cancelQueries({ queryKey: key });
    queryClient.setQueryData<PhraseBook>(key, (book) =>
      book ? { ...book, sections: book.sections.map(change) } : book,
    );
  };

  const order = (linkId: string, ids: string[]) => {
    void draw((s) =>
      s.linkId === linkId
        ? {
            ...s,
            mine: ids.flatMap((id, position) => {
              const phrase = s.mine.find((p) => p.id === id);
              return phrase ? [{ ...phrase, position }] : [];
            }),
          }
        : s,
    );
    last.current = last.current.then(async () => {
      const result = await clinicalResult(() =>
        shell.api.PUT('/me/phrases/order', { body: { linkId, ids } }),
      );
      if (result.kind === 'ok') return;
      toast.show({ type: 'error', title: text('phraseOrderFailed') });
      await reread();
    });
  };

  const restore = async (phrase: DoctorPhrase) => {
    const result = await clinicalResult(() =>
      shell.api.POST('/me/phrases/{id}/restore', { params: { path: { id: phrase.id } } }),
    );
    await reread();
    if (result.kind === 'ok') toast.show({ type: 'success', title: text('phraseRestored') });
    else
      toast.show({
        type: 'error',
        title: text(
          result.kind === 'refused' && result.code === 'gone' ? 'phraseGone' : 'phraseFailed',
        ),
      });
  };

  /** Throws when it was not deleted: the question stays open and says so. */
  const remove = async (phrase: DoctorPhrase) => {
    const result = await clinicalResult(() =>
      shell.api.DELETE('/me/phrases/{id}', { params: { path: { id: phrase.id } } }),
    );
    // Deleted on another device already: gone all the same.
    const gone = result.kind === 'refused' && result.code === 'not_found';
    if (result.kind !== 'ok' && !gone) throw new Error('DELETE /me/phrases/:id failed');
    await draw((s) => {
      const mine = s.mine.filter((p) => p.id !== phrase.id);
      return mine.length === s.mine.length ? s : { ...s, mine, count: mine.length };
    });
    toast.show({
      type: 'success',
      title: text('phraseDeleted', { name: shortName(phrase) }),
      description: text('phraseDeletedText'),
      duration: UNDO_MS,
      ...(gone ? {} : { action: { label: text('phraseUndo'), onAction: () => restore(phrase) } }),
    });
  };

  const hide = async (phrase: PlatformPhrase, hidden: boolean, section: string) => {
    const params = { path: { phraseId: phrase.id } };
    const result = await clinicalResult<unknown>(() =>
      hidden
        ? shell.api.PUT('/me/phrases/platform/{phraseId}/hidden', { params })
        : shell.api.DELETE('/me/phrases/platform/{phraseId}/hidden', { params }),
    );
    if (result.kind !== 'ok') {
      toast.show({ type: 'error', title: text('platformFailed') });
      await reread();
      return;
    }
    await draw((s) => ({
      ...s,
      platform: s.platform.map((p) => (p.id === phrase.id ? { ...p, hidden } : p)),
    }));
    if (hidden)
      toast.show({
        type: 'success',
        title: text('platformHiddenToast', { name: shortName({ label: null, text: phrase.text }) }),
        description: text('platformHiddenToastText', { section }),
        action: { label: text('phraseUndo'), onAction: () => hide(phrase, false, section) },
      });
  };

  return { order, remove, hide };
}
