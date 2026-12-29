# ToothCard

The tooth chosen on the dental chart: its number, its name, and its surfaces as buttons for the next record.

Coded from the dental chart the owner approved on 2026-12-28 (`design/screens/dental-chart`, slice B-01-01), tested in Arabic RTL and English LTR, light and dark.

## When to use
- Beside the mouth on a laptop, under it on a tablet, in the sheet of a phone.
- Not for a list of what is recorded: that stands under the surfaces, as `children` in code.

## Look
The number on green, the tooth enlarged in a round picture, six buttons in two rows. Chosen: filled green and bolder. What a surface already holds is a small mark on the button's corner, the legend's own. MOD is dashed: it is a short way to three surfaces, not a surface.

## Behaviour
Every surface is a toggle; MOD chooses its three or takes them back and leaves the others alone. A front tooth has a biting edge and no MOD. An empty place has no surfaces, and says so. With no tooth the card says how to choose one.

## What you provide (design system)
`tooth` (or null), `surfaces`, `picked`, `together`; in code also `picture` (from the mouth package), `action` and `children`.

## Tokens
`shifa-color-brand-primary`, `shifa-color-brand-on-primary`, `shifa-color-border-default`, `shifa-color-clinical-finding`, `shifa-color-clinical-existing`, `shifa-color-clinical-planned`.
