# ItemPicker

What can be recorded on the chosen tooth, as small pictures in groups, the dentist's favourites first.

Coded from the dental chart the owner approved on 2026-12-28 (`design/screens/dental-chart`, slice B-01-01), tested in Arabic RTL and English LTR, light and dark.

## When to use
- Under the tooth card. In the plan, give only what can be done: nothing is greyed out.
- Not for a long list to search (GroupedPicker).

## Look
Tabs over tiles, four in a row: the picture, its name, and on a computer the key in the corner. In hand: a doubled green edge and a bolder word.

## Behaviour
Shift with 1 to 9 takes a favourite from anywhere on the page but a field or a dialog, since plain digits type a tooth's number. «غيّر المفضلة» turns the tiles into a choice of favourites.

## What you provide (design system)
`favourites`, `groups`, `taken`, `planned`, each item with a `sign`; in code an item has a `picture`, and there are `onTake`, `onFavouriteToggle` and `keysOff`.

## Tokens
`shifa-color-brand-primary`, `shifa-color-brand-primary-soft`, `shifa-color-border-default`, `shifa-color-clinical-planned`.
