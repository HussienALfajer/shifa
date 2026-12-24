// Lays a document out on its pages (spec A-08 criteria 23, 44; ADR-0058). Page boxes are drawn, not
// left to the browser's own page breaks, because each page says «صفحة 1 من 2» and a page that goes on
// says «يتبع في الصفحة 2» under its last drug, which CSS cannot know. The same constant runs in the
// clinic's browser and in Gotenberg, over the page as `document.ts` wrote it for one sheet:
// * a drug line is never split; the header and the patient are on every page;
// * the last page holds the advice and the signature, and at least one line before them, unless
//   long advice in large text on paper printed beforehand leaves no room for it;
// * a block taller than a page makes that page taller: nothing is ever cut.
// It holds no data. The page's own policy lets this script run by its hash and no other.
export const PAGES_SCRIPT = `(function () {
  'use strict';
  var all = function (root, selector) {
    return Array.prototype.slice.call(root.querySelectorAll(selector));
  };
  function fits(paper) {
    var space = paper.getBoundingClientRect();
    var last = 0;
    all(paper, ':scope > *:not(.across)').forEach(function (part) {
      if (!part.hidden) last = Math.max(last, part.getBoundingClientRect().bottom);
    });
    var below = parseFloat(getComputedStyle(paper).paddingBottom) || 0;
    return last <= space.bottom - below + 0.5;
  }
  function layOut(doc) {
    var first = doc.querySelector('.paper');
    var list = function (paper) {
      return paper.querySelector('.lines');
    };
    var papers = [first];
    var current = first;
    if (list(first) && !fits(first)) {
      var lines = all(first, '.lines > li');
      var tail = all(first, '[data-tail]');
      var remove = function (part) {
        part.remove();
      };
      lines.forEach(remove);
      tail.forEach(remove);
      var shell = first.cloneNode(true);
      all(shell, '[data-first]').forEach(remove);
      all(shell, '[data-next]').forEach(function (part) {
        part.hidden = false;
      });
      var open = function () {
        current = shell.cloneNode(true);
        doc.append(current);
        papers.push(current);
      };
      var place = function (part) {
        var space = current.querySelector('.space');
        if (part.dataset.tail === 'before') space.before(part);
        else space.after(part);
      };
      lines.forEach(function (line) {
        list(current).append(line);
        if (!fits(current) && list(current).children.length > 1) {
          line.remove();
          open();
          list(current).append(line);
        }
      });
      tail.forEach(place);
      if (!fits(current) && list(current).children.length > 1) {
        tail.forEach(remove);
        lines[lines.length - 1].remove();
        open();
        list(current).append(lines[lines.length - 1]);
        tail.forEach(place);
      }
      if (!fits(current)) {
        tail.forEach(remove);
        tail.forEach(function (part) {
          var held = list(current).children.length > 0 || current.querySelector('[data-tail]');
          place(part);
          if (held && !fits(current)) {
            part.remove();
            open();
            place(part);
          }
        });
      }
    }
    papers.forEach(function (paper, i) {
      all(paper, '[data-page]').forEach(function (part) {
        part.textContent = String(i + 1);
      });
      all(paper, '[data-pages]').forEach(function (part) {
        part.textContent = String(papers.length);
      });
      var rows = list(paper);
      var bare = !rows || rows.children.length === 0;
      all(paper, '.rx, .end').forEach(function (part) {
        // The sign is an SVG, which has no \`hidden\` of its own.
        if (rows) part.toggleAttribute('hidden', bare);
      });
      var goesOn = papers[i + 1] && list(papers[i + 1]).children.length > 0;
      var next = paper.querySelector('[data-goes-on]');
      if (goesOn && next) {
        next.textContent = 'يتبع في الصفحة ' + String(i + 2);
      }
      if (!fits(paper)) paper.classList.add('tall');
    });
  }
  // A page that cannot be laid out never says it is ready: no cut paper is kept or printed.
  function ready() {
    all(document, '.doc').forEach(layOut);
    document.documentElement.dataset.ready = 'true';
  }
  // Asked for by what the page says: a file for ş or ğ is another than that for a or ب, and one
  // still on its way when the page is printed leaves its line white.
  var said = document.body.textContent + 'صفحة يتبع 0123456789';
  var fonts = ['400', '700'].map(function (weight) {
    return document.fonts.load(weight + ' 1em Vazirmatn', said);
  });
  var pictures = all(document, 'img').map(function (img) {
    return img.decode().catch(function () {});
  });
  Promise.all(fonts.concat(pictures)).then(ready, ready);
})();`;

/** The base64 SHA-256 of the script (a test computes it). */
export const PAGES_SCRIPT_HASH = '4z2S+dMWhNpxYu1aLMWn0HSvTBilEXb0zKmDd2j+0qc=';

/** True once the pages are laid out in their font: what Gotenberg and a printing browser wait for. */
export const READY_EXPRESSION = "document.documentElement.dataset.ready === 'true'";
