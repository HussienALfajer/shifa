// Slice A-07-11's contract check (screen contract rows «الزيارة», «الملحق», «عباراتي»): every answer
// the page tests use parses with the contract's own schema, and every section, reason and file
// type the contract can send has its word on the screen.

import { PUBLISHED_TEMPLATES, renderNote } from '@shifa/clinical-templates/note';
import {
  AddendumReason,
  AppointmentTypeList,
  AttachContext,
  AttachmentList,
  AttachmentSummary,
  AttachmentType,
  AttachRequest,
  HideReason,
  PhraseBook,
  QueueMine,
  SaveNoteRequest,
  SaveNoteResult,
  StartUploadRequest,
  Upload,
  UploadedFile,
  UploadOffset,
  Visit,
} from '@shifa/contracts';
import { describe, expect, it } from 'vitest';
import { HIDE_WORD } from '../src/clinical/files/hide-dialog.tsx';
import { FILE_WORD, REASON_WORD, SECTION_WORD } from '../src/clinical/text.ts';
import { TYPES } from './a04-support.ts';
import { IN_ROOM, samerCard } from './a05-board-support.ts';
import { mine } from './a05d-support.ts';
import {
  attachment,
  context,
  fileServer,
  hiddenAttachment,
  PATIENT,
  pdfAttachment,
} from './a07-files-support.ts';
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

describe('the files’ answers parse with the contracts (A-07-14)', () => {
  it('attachments in every state, the list and what the form asks', () => {
    const items = [attachment(1), pdfAttachment(2), hiddenAttachment(3)];
    for (const item of items) parses(AttachmentSummary, item);
    parses(AttachmentList, { items, hiddenCount: 1, allowed: ['attach', 'view_hidden'] });
    parses(
      AttachContext,
      context({
        visits: [
          { id: VISIT_ID, startedAt: '2026-12-01T07:00:00.000Z', doctorName: 'د. سامر' },
          { id: VISIT_ID, startedAt: null, doctorName: null },
        ],
      }),
    );
  });

  it('the upload routes, as the fake server answers them', async () => {
    const server = fileServer();
    const ask = async (method: string, path: string, body?: BodyInit) => {
      const answer = await server.answer(
        new Request(`https://clinic.test/api${path}`, { method, body: body ?? null }),
      );
      return (await answer?.json()) as Record<string, unknown>;
    };
    const start = {
      purpose: 'attachment',
      patientId: PATIENT.id,
      declaredMime: 'application/pdf',
      size: 2000,
      sha256: 'a'.repeat(64),
      fileName: 'a.pdf',
    };
    parses(StartUploadRequest, start);
    const upload = await ask('POST', '/files/uploads', JSON.stringify(start));
    parses(Upload, upload);
    const at = `/files/uploads/${String(upload['uploadId'])}`;
    parses(UploadOffset, await ask('PUT', `${at}/chunks/0`, new Uint8Array(2000)));
    parses(UploadedFile, await ask('POST', `${at}/commit`));
    const attach = {
      commandId: VISIT_ID,
      fileId: upload['uploadId'],
      type: 'lab_result',
      paperDate: '2026-12-01',
    };
    parses(AttachRequest, attach);
    parses(
      AttachmentSummary,
      await ask('POST', `/clinical/patients/${PATIENT.id}/attachments`, JSON.stringify(attach)),
    );
  });

  it('every reason for hiding has its word', () => {
    expect(Object.keys(HIDE_WORD).sort()).toEqual([...HideReason.options].sort());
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
