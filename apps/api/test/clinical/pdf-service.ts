// A stand-in for the PDF service (ADR-0058) on the loopback: it checks the password, keeps the page
// it was sent and answers a small PDF that differs with it. The real one is tested with the templates
// (packages/print-templates); here it can be stopped and started.
import { createHash } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { PdfServiceConfig } from '@shifa/print-templates/node';

export interface FakePdfService {
  readonly config: PdfServiceConfig;
  /** The pages sent, oldest first. */
  readonly pages: string[];
  /** While true every request is refused. */
  down: boolean;
  /** An answer waits for it. */
  held: Promise<undefined>;
  stop: () => Promise<void>;
}

const USERNAME = 'shifa-test';
const PASSWORD = 'local-test-password-0123456789abcdef';
const EXPECTED = `Basic ${Buffer.from(`${USERNAME}:${PASSWORD}`).toString('base64')}`;

export async function startFakePdfService(): Promise<FakePdfService> {
  const server: Server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => {
      if (service.down) {
        res.writeHead(503).end('the page was: secret');
        return;
      }
      if (req.headers.authorization !== EXPECTED) {
        res.writeHead(401).end();
        return;
      }
      const body = Buffer.concat(chunks);
      const page = /<!doctype html>[\s\S]*<\/html>/.exec(body.toString('utf8'))?.[0];
      if (page === undefined) {
        res.writeHead(400).end();
        return;
      }
      service.pages.push(page);
      const hash = createHash('sha256').update(page).digest('hex');
      void service.held.then(() => {
        res.writeHead(200, { 'content-type': 'application/pdf' });
        res.end(`%PDF-1.7\n% ${hash}\n%%EOF`);
      });
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  const service: FakePdfService = {
    config: { url: `http://127.0.0.1:${String(port)}`, username: USERNAME, password: PASSWORD },
    pages: [],
    down: false,
    held: Promise.resolve(undefined),
    stop: () =>
      new Promise((resolve) => {
        server.closeAllConnections();
        server.close(() => {
          resolve();
        });
      }),
  };
  return service;
}
