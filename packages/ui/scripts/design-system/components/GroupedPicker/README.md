# GroupedPicker

One search over titled groups of options, with the typed text as the last choice: the diagnosis picker.

Coded from the sheet the owner approved on 2026-12-16 (Shifa Screens · Clinic web, page "Proposals", `A07SheetDecimal`; on its screen `A07DiagnosisPicker`, slice A-07-01), tested in Arabic RTL and English LTR, light and dark, both densities.

## When to use
- A long coded list with the doctor's own choices first, where free text is allowed: diagnoses.
- Not for one field of a form (Combobox), several values (MultiCombobox) or running a command (CommandPalette).

## Look
The search field, then each group under its small title in a bordered box. A row has the name with the matched part in bold, a second line with the code in a chip, the Latin name and a note, and its badges at the end. The active row takes the selection colour; a row that cannot be picked is raised and says why. The free-text row is last, with a dashed edge and a plus.

## Behaviour
The caller searches and gives the groups. Up and Down cross the groups, Home and End go to the ends, Enter picks; after a search the first match is active, the free-text row never by itself. Escape clears the search, then closes the dialog around it. Put it in a Dialog, full screen on a phone.

## What you provide (design system)
`label`, `placeholder`, `hint`, `defaultQuery`, `groups` (`id`, `title`, `options`), `freeText` (`label`, `description`), `loading`, `notice` (`title`, `text`); in code also `query` with `onQueryChange`, `onSelect` and `emptyState`.

## Tokens
`shifa-size-row`, `shifa-color-selection-default`, `shifa-color-selection-subtle`, `shifa-color-border-default`, `shifa-color-border-strong`, `shifa-color-bg-surface-raised`, `shifa-color-text-muted`.
