# AttachmentThumb

One attachment of a chart as a card that opens it: a photo, a film, a lab result, a report.

Coded from the sheet the owner approved on 2026-12-16 (Shifa Screens · Clinic web, page "Proposals", `A07SheetUpload`; on its screen `A07Gallery`, slice A-07-01), tested in Arabic RTL and English LTR, light and dark, both densities.

## When to use
- The gallery of a chart and the attachments of a visit, in a grid.
- Not for a file still uploading (UploadRow).

## Look
A small picture in 4:3, or a file icon with the PDF's pages in a badge; under it the type, a title, the date and who added it. «أُضيف بعد التوقيع» and «مخفي» are words with an icon; a hidden one is dashed and pale. The one open in the viewer has a thick edge in the focus colour.

## Behaviour
A button named by its words. A picture whose link no longer loads gives way to the icon, and the card still opens. The component keeps no picture.

## What you provide (design system)
`kind`, `src`, `type`, `title`, `date`, `by`, `pages`, `addedAfterSigning`, `hidden`, `selected`, `loading`; in code also `onOpen`.

## Tokens
`shifa-color-border-default`, `shifa-color-border-strong`, `shifa-color-border-focus`, `shifa-color-selection-default`, `shifa-color-bg-app`, `shifa-color-icon-muted`.
