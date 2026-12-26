# Design principles

Status: Living · Last updated: 2026-12-25 · Owner: product owner
Sources: [vision](vision.md) (Principles), [design system](../architecture/design-system.md), and the decisions cited on each line. Nothing here is new; a new principle needs the owner.

What every drawing, screen and text of Shifa is judged on. Values, components and the design project's rules are in the design system; this page says what they are for.

## 1. Reception decides
- Every front-desk flow beats the paper notebook in speed (vision). Fewer presses, keyboard paths, smart defaults (ADR-0042).
- One thing leads. On the doctor's screen the patient in the room is one large card with a wide primary button, and nothing competes with it (OD-57).
- Desktop, 10-inch tablet and phone are each drawn, at the sizes the spec names (ADR-0047).

## 2. Dense where work is dense, calm everywhere
- The language is Warm: generous cards, rounder shapes, large text, obvious buttons, nothing clever (OD-57).
- Two densities. Comfortable by default, 44 px controls; compact for pointer devices only, at least ten queue rows at 1366 × 768. The tablet and the phone stay comfortable (OD-57).

## 3. Arabic first
- Right to left is the design, not a mirror of it: logical sides, mirrored directional icons, Latin fragments (drugs, units, ids, phones) isolated.
- Type is sized for Arabic: at least 14 px for data and 16 px for body text, generous line height (design system, "RTL and typography").
- Western digits everywhere, on screen and paper; typed Arabic-Indic digits are accepted (OD-20).
- Dates dd/mm/yyyy, Levantine month names, the week from Saturday, thousands with a comma (OD-61).

## 4. Meaning that cannot be mistaken
- Status is an icon and a word; colour is the third cue, never the only one (OD-57).
- Red is for critical clinical alerts and nothing else. Status and clinical colours are locked: a clinic's brand never changes them (design system, "Boundaries").
- One term for one thing across the screens (the `critic`'s checklist, ADR-0056).
- The side and the tooth number are validated, never assumed (vision); an amount always carries its currency (ADR-0018).

## 5. The line will be cut
- Reception keeps working without the server, and a server that does not answer in time counts as away (OD-242).
- The screen always says how long it has been offline and how many changes wait (SCH-33). What needs the network says so and never saves silently.
- After a reconnect a changed number is shown as changed (SCH-32).

## 6. Every state is designed
- Empty, loading, error, no permission, offline, very long text and the narrowest size are drawn with the screen, not discovered in code (ADR-0042, ADR-0047).
- An error says in plain Arabic what to do; empty and error states help the person on (ADR-0042, ADR-0056).

## 7. Privacy is visible
- Numbers, not names, are called aloud by default (VOX-02), and the waiting-room screen hides names by default (SCH-29).
- Every read of a record leaves a trace, and patients can see who opened their file (vision, data handling §3).

## 8. For everyone
- WCAG 2.2 contrast in light and dark, a visible focus, text to 200 %, 48 dp targets in the app, reduced motion respected (OD-56, OD-57, ADR-0011, ADR-0065).
- Light is the default; dark is the person's choice and the waiting-room screen's default (OD-57).
