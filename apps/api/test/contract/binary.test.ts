// Contracts of bytes (A-07-08): a `binary` request and a `produces` answer in the document, only
// where a file needs them, and the start-up check of a contract that declares them wrongly. The
// parser and the 415 of any other route: test/files/uploads.test.ts.
import { Body, Controller, Get, Post } from '@nestjs/common';
import { defineContract } from '@shifa/contracts';
import { describe, expect, it } from 'vitest';
import { Public } from '../../src/access/index.ts';
import { Contract } from '../../src/platform/contract/index.ts';
import { buildOpenApiDocument } from '../../src/platform/contract/openapi.ts';
import { buildTestApp, offlineDb, TestAnything } from '../support.ts';

const both = defineContract({
  operationId: 'testBothBodies',
  method: 'POST',
  path: '/__bytes/both',
  request: { body: TestAnything, binary: { maxBytes: 10 } },
  responses: { 201: TestAnything },
});
const described = defineContract({
  operationId: 'testDescribedBytes',
  method: 'GET',
  path: '/__bytes/described',
  produces: ['image/png'],
  responses: { 200: TestAnything },
});

@Controller('__bytes')
class BytesController {
  @Public()
  @Contract(both)
  @Post('both')
  both(@Body() body: Buffer): number {
    return body.length;
  }

  @Public()
  @Contract(described)
  @Get('described')
  described(): string {
    return 'never';
  }
}

interface Described {
  requestBody?: { content: object };
  responses: Record<string, { content?: object }>;
}

describe('contracts of bytes', () => {
  it('only an upload’s chunk and a photo take bytes; files, images, clips and tiles answer them', async () => {
    const { app } = await buildTestApp({ db: offlineDb() });
    try {
      const lines = Object.entries(buildOpenApiDocument(app).paths).flatMap(([path, item]) =>
        Object.entries(item as Record<string, Described>).flatMap(([method, op]) => [
          ...Object.keys(op.requestBody?.content ?? {}).map((t) => `${method} ${path} takes ${t}`),
          ...Object.entries(op.responses).flatMap(([status, r]) =>
            Object.keys(r.content ?? {}).map((t) => `${method} ${path} answers ${status} ${t}`),
          ),
        ]),
      );
      expect(lines.filter((line) => !line.endsWith('application/json')).sort()).toEqual([
        // A-12-04: a part of a full export, or a range of it
        'get /clinic/exports/content/{token} answers 200 application/octet-stream',
        'get /clinic/exports/content/{token} answers 206 application/octet-stream',
        // A-08-02: the logo, and a doctor's own signature or stamp, as the server drew them
        'get /clinic/print-settings/logo answers 200 image/png',
        'get /clinical/attachments/{id}/thumbnail answers 200 image/jpeg',
        // A-08-04: the PDF kept with an issued document
        'get /clinical/documents/{id}/file answers 200 application/pdf',
        'get /files/content/{token} answers 200 application/pdf',
        // A-12-03: a report as an Excel file
        'get /files/content/{token} answers 200 application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'get /files/content/{token} answers 200 image/jpeg',
        'get /files/content/{token} answers 200 image/png',
        'get /files/content/{token} answers 200 image/webp',
        'get /me/print-profile/images/{kind} answers 200 image/png',
        // A-11b-04: a released paper on the patient's phone
        'get /patient/papers/{id}/file answers 200 application/pdf',
        'get /patient/papers/{id}/file answers 200 image/jpeg',
        'get /patient/papers/{id}/file answers 200 image/png',
        'get /patient/papers/{id}/file answers 200 image/webp',
        // A-11a-02: a page of a paper drawn for the super admin; a listed doctor's photo, the map
        'get /platform/verifications/{id}/papers/{paperId} answers 200 image/jpeg',
        'get /platform/voice-packs/{id}/clips/{key}/audio answers 200 audio/ogg',
        'get /public/clinics/{address}/doctors/{slug}/photo/{photoId} answers 200 image/jpeg',
        'get /public/map/tiles/{z}/{x}/{y} answers 200 application/vnd.mapbox-vector-tile',
        'get /voice/clips/{sha256} answers 200 audio/ogg',
        'put /files/uploads/{uploadId}/chunks/{offset} takes application/octet-stream',
        'put /me/public-profile/photo takes application/octet-stream',
        'put /me/verification/papers/{paperId}/chunks/{offset} takes application/octet-stream',
        'put /platform/voice-packs/uploads/{uploadId}/chunks/{offset} takes application/octet-stream',
      ]);
    } finally {
      await app.close();
    }
  }, 30_000);

  it('the app refuses to start with two kinds of body, or a schema for bytes', async () => {
    const start = buildTestApp({ db: offlineDb(), controllers: [BytesController] });
    await expect(start).rejects.toThrow(/both: .*both a JSON and a binary body/);
    await expect(start).rejects.toThrow(/described: .*an answer of bytes has a schema/);
  });
});
