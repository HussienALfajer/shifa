// Slice A-05-12 (spec A-05 criteria 14, 15, 40; contract `Ticket`; sheet A05SheetTicket): the
// ticket as printed. `ticketView()` turns the API's ticket into what the Ticket component draws, in
// the branch's time zone with Western digits («نسخة · 10:58» on a reprint, «مؤقت» offline, «~»
// before the expected time). `printTicket()` prints it from its own page (an iframe) sized to the
// roll (`@page` 80 or 58 mm wide, as long as the ticket), in Vazirmatn, then removes the page.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { printTicket, ticketView } from '../src/tickets/ticket-print.tsx';
import { ticket } from './a05t-support.tsx';

const TZ = 'Asia/Damascus';

afterEach(() => {
  for (const frame of document.querySelectorAll('iframe')) frame.remove();
});

describe('ticketView', () => {
  it('maps a ticket to the drawing’s fields in the branch’s zone', () => {
    expect(ticketView(ticket(), TZ)).toEqual({
      width: 80,
      variant: 'normal',
      clinic: 'مجمع النجار الطبي',
      branch: 'فرع الشهباء',
      number: 14,
      label: 'د. سامر حداد · العيادة 3',
      ahead: 2,
      eta: '10:40',
      url: 'https://clinic.example.test/q/Qm7xK2pV9cR4sLw8Zt1bNa',
      printedAt: '02/12/2026 · 10:22',
      copyAt: undefined,
    });
  });

  it('a reprint is «نسخة» with its time; an offline ticket «مؤقت»; 58 mm kept', () => {
    const copy = ticketView(
      ticket({ copy: true, printedAt: '2026-12-02T07:58:00.000Z', width: '58' }),
      TZ,
    );
    expect(copy.variant).toBe('copy');
    expect(copy.copyAt).toBe('10:58');
    expect(copy.width).toBe(58);
    expect(ticketView(ticket({ provisional: true }), TZ).variant).toBe('provisional');
  });

  it('a ticket without an estimate or a count prints a dash and 0', () => {
    const view = ticketView(ticket({ expectedAt: null, ahead: null }), TZ);
    expect(view.eta).toBe('—');
    expect(view.ahead).toBe(0);
  });
});

describe('printTicket', () => {
  it('prints from a page sized to the roll, in Vazirmatn, then removes it', async () => {
    const printed: { css: string; body: string }[] = [];
    await printTicket(ticket({ width: '58' }), TZ, {
      print: (win) => {
        const doc = win.document;
        printed.push({
          css: [...doc.querySelectorAll('style')].map((s) => s.textContent).join('\n'),
          body: doc.body.textContent,
        });
      },
    });
    expect(printed).toHaveLength(1);
    const [page] = printed;
    expect(page?.css).toMatch(/@page \{ size: 58mm \d+mm; margin: 0; \}/);
    expect(page?.css).toContain("font-family: 'Vazirmatn'");
    expect(page?.body).toContain('14');
    expect(page?.body).toContain('د. سامر حداد · العيادة 3');
    expect(document.querySelectorAll('iframe')).toHaveLength(0);
  });

  it('a page never shorter than the ticket’s minimum length', async () => {
    let css = '';
    await printTicket(ticket(), TZ, {
      print: (win) => {
        css = [...win.document.querySelectorAll('style')].map((s) => s.textContent).join('\n');
      },
    });
    const length = Number(/size: 80mm (\d+)mm/.exec(css)?.[1]);
    expect(length).toBeGreaterThanOrEqual(60);
  });

  it('prints nothing when who asked has left while the ticket was laid out', async () => {
    const print = vi.fn();
    let here = true;
    const printing = printTicket(ticket(), TZ, { print, stillHere: () => here });
    here = false;
    await printing;
    expect(print).not.toHaveBeenCalled();
    expect(document.querySelectorAll('iframe')).toHaveLength(0);
  });

  it('removes the page even when printing throws', async () => {
    await expect(
      printTicket(ticket(), TZ, {
        print: () => {
          throw new Error('no printer');
        },
      }),
    ).rejects.toThrow('no printer');
    expect(document.querySelectorAll('iframe')).toHaveLength(0);
  });
});
