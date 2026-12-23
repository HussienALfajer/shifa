// Slice A-07-11's contract check (screen contract rows «الزيارة», «الملحق», «عباراتي»): every answer
// the page tests use parses with the contract's own schema, and every section, reason and file
// type the contract can send has its word on the screen.

import { PUBLISHED_TEMPLATES, renderNote } from '@shifa/clinical-templates/note';
import {
  AddendumReason,
  AppointmentTypeList,
  AttachmentType,
  PhraseBook,
  QueueMine,
  SaveNoteRequest,
  SaveNoteResult,
  Visit,
} from '@shifa/contracts';
import { describe, expect, it } from 'vitest';
import { FILE_WORD, REASON_WORD, SECTION_WORD } from '../src/clinical/text.ts';
import { TYPES } from './a04-support.ts';
import { IN_ROOM, samerCard } from './a05-board-support.ts';
import { mine } from './a05d-support.ts';
import { ADDENDUM, book, savedNote, signedVisit, VISIT_ID, visit } from './a07-visit-support.ts';

const parses = (schema: { safeParse: (v: unknown) => { success: boolean } }, value: unknown) => {
  expect(schema.safeParse(value).success).toBe(true);
};

describe('the answers parse with the contracts', () => {
  it('a draft and a signed visit', () => {
    parses(Visit, visit());
    parses(Visit, visit({ appointment: null, own: false, allowed: [] }));
    parses(Visit, signedVisit({ addenda: [ADDENDUM] }));
  });

  it('a save and its answer, the phrases, the queue card with the visit, the types', () => {
    const request = {
      commandId: VISIT_ID,
      deviceTime: '2026-12-03T07:40:00.000Z',
      sections: [{ linkId: 'plan', text: 'راحة', baseVersion: 0 }],
    };
    parses(SaveNoteRequest, request);
    parses(SaveNoteResult, savedNote(request));
    parses(PhraseBook, book());
    const inRoom = {
      ...IN_ROOM,
      visit: { id: VISIT_ID, state: 'draft' as const, hasVitals: true },
    };
    parses(QueueMine, mine({ card: samerCard({ inRoom }) }));
    parses(AppointmentTypeList, TYPES);
  });
});

describe('the words cover what the contract sends', () => {
  it('every section of every published template', () => {
    for (const template of PUBLISHED_TEMPLATES)
      for (const { linkId } of renderNote({ template, answers: [] }))
        expect(SECTION_WORD[linkId], linkId).toBeDefined();
  });

  it('every reason and file type', () => {
    expect(Object.keys(REASON_WORD).sort()).toEqual([...AddendumReason.options].sort());
    expect(Object.keys(FILE_WORD).sort()).toEqual([...AttachmentType.options].sort());
  });
});
