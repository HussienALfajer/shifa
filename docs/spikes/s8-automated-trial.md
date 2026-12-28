# Spike S8: automated trial of the dental chart by simulated dentists

Date: 2026-12-28 · Prototype: `spikes/s8-charts/prototype` after PRs 391 and 392 · Spec: [0.3-S8](../specs/spikes/0.3-s8-charts.md) · Slice: [S8b](../slices/0.3-s8b-charts-session-mode.md) · Status: the 14 faults are fixed in the prototype ([what was changed](#after-the-trial-the-faults-are-fixed)); the rest is open

**This is not one of the sessions with dentists.** The testers were AI agents. It finds unclear buttons, extra steps, wrong records and missing records. It cannot tell whether real dentists are fast with it, which words Syrian dentists use, or whether they would use it every day. S8c still has no result.

## Answer
- **Recording what is asked works.** All 60 tasks (6 testers, 10 tasks each) ended right, with no help, no undo and no wrong tooth in the record. The gum entry was the part they liked most: 42 numbers without one correction by all six.
- **A free day of work does not.** Asked at the end, all six said they would not replace their present way with it tomorrow. They named the same reasons: treatment cannot be marked as done, causes cannot be recorded (fracture, root remnant, pulp diagnosis, impaction), and there is no note and no date.
- **Two faults write or drop something the doctor did not ask for** and are to be fixed before any dentist tries it: findings 1 and 2.

## How it was done
- Six dentists: hurried general dentist (laptop 1366 x 768), periodontist (laptop), prosthodontist (desktop 1536 x 864), a 63-year-old with little computer experience (tablet 800 x 1180), paediatric dentist (tablet 1180 x 800), young dentist with an interest in endodontics (phone 390 x 844). Two patients for the explanation: a mother of an eight-year-old, and a man of 42 who distrusts dentists.
- Each saw only pictures of the screen and could only tap, scroll, pull, pinch or press keys, with taps landing a few pixels off as a finger does. They got the task cards, never the code, this repository, the guide or each other's findings. Their file access was checked afterwards: none opened anything else.
- First the ten tasks of the session mode, then a day with five to seven cases of their own field, then the five closing questions. The page's own log judged tasks 1 to 9. The spoken answer of task 10 was compared by hand: all six named the three sites.
- The faults below were then checked by the session that ran the trial: **repeated** means it happened again in a plain browser without the test device, **code** means the cause was read in the source, **seen** means on the pictures of the testers.

## Faults, worst first

| # | What happens | Who | Checked |
|---|---|---|---|
| 1 | **On touch, one tap acts twice.** The tooth opens on `pointerup`, the page changes, and the `click` of the same tap then falls on whatever is now under the finger. On the phone a tap on the healthy tooth 45 recorded it as **extracted**. On the tablet, with the page scrolled down, a tap on 25 opened **23** | phone, tablet | Repeated, both |
| 2 | **In the gum exam Enter leaves out a whole tooth.** After "skip tooth" was pressed with the mouse the button keeps the focus, so Enter presses it again: the next tooth leaves the exam with its numbers, and the total shrinks with it, so nothing looks wrong. The numbers return only with "measure again" | periodontist | Repeated |
| 3 | **When a milk tooth falls, its history is deleted without a word.** "The permanent tooth has erupted" clears every record on the milk tooth; the line says only that the place has changed. Going back does not bring it back; undo does | paediatric | Repeated, code (`swapMilk`) |
| 4 | **A treated tooth stays ill.** A filling on a carious surface leaves the caries; a crown, a filling or a root canal that was planned and is then recorded as done leaves the plan beside it. The patient is still told "here is caries". Only extraction and implant close their plan | 5 of 6 | Repeated, code |
| 5 | **Bleeding that was never examined counts as "no bleeding".** Entering depths alone shows 0 %, and lowers the percentage of a half-finished exam | periodontist | Repeated, code (`summary`) |
| 6 | **A planned implant is not drawn in the explanation.** The text says "we place an implant", the picture "after treatment" shows the same gap, with roots and bone too. An existing implant without a crown is a gap as well, and a pocket beside it is explained as one of a natural tooth | 5 of 6 | Seen |
| 7 | **A bridge on two planned implants is refused** ("tooth 16 is not present") | prosthodontist | Code (`whyNoBridge`) |
| 8 | **An extracted tooth under a planned bridge looks present**: the × goes away and all three units look like crowns | 6 of 6 | Seen |
| 9 | **The explanation is wrong for some teeth**: an abutment with caries is told only its filling; a tooth whose nerve was removed is drawn with a red living nerve when a second root canal is planned | prosthodontist, young dentist | Code, seen |
| 10 | **Undo in the gum exam says nothing**, and can take back a number on a tooth that is hidden because it was recorded as extracted meanwhile | young dentist | Code |
| 11 | **After a correction the next number replaces the neighbour's number**, without a word | periodontist | Code (`enter`) |
| 12 | "We show the most important ones" prefers a tooth that got worse over a deeper one: 45 with 4 mm was told, 16 and 27 with 6 mm and bleeding were not | periodontist | Code (`gumStories`) |
| 13 | The view "plan" hides existing crowns and bridges but keeps the × of the gap, so restored teeth look untreated | prosthodontist | Code (`only`) |
| 14 | Digits typed as ٠ to ٩ are ignored. No tester could type them; found while checking | none | Code |

Reported once and not confirmed: the first of two digits was lost right after a bridge was recorded (the test device was slow at that moment).

## Confusing
- **"Missing" (مفقود) or "extracted" (مقلوع).** All six remarked on "never formed": "missing" does not say congenitally absent, and the help does not tell the two apart. "In the mouth" above "extracted" reads as a contradiction; two of them say "present state".
- **Existing or planned.** Three nearly recorded the planned crown as existing. The choice then stays on "planned" for the next tooth.
- **The line above names what the mouse is over**, not what is chosen: "tooth 36, occlusal" was read as chosen, and cost the hurried dentist two extra presses.
- **A bridge asks again for the tooth that is already chosen**, and its text sounds as if a cantilever were not allowed; it is.
- The numbers read back in Arabic run against the table on the tongue side ("2 2 3" or "3 2 2"?).
- "Nothing to explain here" was not understood by five; four misread or doubted "10+"; "3▲" was read as "3 more" instead of "was 3".
- The comparison lists changes of 2 mm or more and does not say whether others changed by 1 mm.
- Four × in one line of a filling; one × removes a whole bridge without asking.
- What is recorded on a tooth lies below the edge of the screen, on the laptop and on the tablet.

## Missing for the daily work
- By all or nearly all: **"done today"** on a plan, with its date; **a short note** on a tooth; fracture and trauma; the material of a restoration.
- General: root remnant, depth of caries, a written list of the plan. Periodontics: furcation, mobility, suppuration, plaque, a single quadrant. Endodontics: pulp and apical diagnosis, retreatment, impaction, surgical extraction. Prosthodontics: veneer, post and core, removable denture, shade. Paediatric: pulpotomy, stainless steel crown, sealant, space maintainer, partly erupted.

## The explanation, as patients
Both understood where the problem was and that a deep pocket collects germs. The comparison with the last exam convinced the man more than anything else ("a measurement, not words"), also because two pockets were said to be unchanged. Trust fell in both at the same places:
- **An extraction without a reason**: "this is the tooth now. We extract this tooth." beside a tooth that looks white and healthy. The mother left more afraid than she came, and neither would agree to it.
- **An implant that is not in the picture** (fault 6): "as if I pay and nothing changes".
- **Caries without a plan** is told and left there, without "to be discussed"; no word on treatment of the gum.
- Not answered anywhere: is it needed, what first, what if I leave it, does a new tooth come after the milk tooth, how many visits.
- "Your right" is said to the mother about her son's mouth. Numbers such as 85 and the colours under them mean nothing to them. The red pulp and the orange caries frightened both. The end goes back to the start without a summary.

## Liked by most
The line "recorded: tooth 36, caries, occlusal" after each step; MOD in one press; the gum entry that moves on by itself in the order the numbers are called; "it was 5 and is now 8"; the warning that names what an extraction takes away; the mixed dentition that is ready for a child; the picture of the probe in the pocket.

## Limits
- Agents are more patient, more exact and more polite than people. Their times are not reported, because the clock of the test device only estimates them.
- The drawing ran without a graphics card. The two touch faults were seen in Chromium that imitates a phone and a tablet: confirm them on a real device after the fix.
- Clinical remarks are the agents' and were not checked by a dentist.
- The skeleton chart was left out (postponed by the owner).

## Proposed next
1. Fix the faults in the prototype before a dentist sees it. Done, see below.
2. Take the missing records and "done today" into the specs of phase B.
3. At least one real dentist tries the chart before any clinic uses it.

## After the trial: the faults are fixed
The owner chose the same day to have all 14 fixed. Each has a test in `test/trial.test.ts` or `e2e/trial.spec.ts`; the two touch tests fail on the old code.

| # | Now |
|---|---|
| 1 | The drawing acts on the `click` of a tap, not on `pointerup`, so nothing follows on the changed page |
| 2 | A button pressed with the mouse does not keep the keyboard focus; "skip tooth" gives it up after the keyboard too |
| 3 | The record of a milk tooth stays, is shown on the card of the permanent one, and comes back with it. A tooth in a bridge does not change places |
| 4 | A filling, a crown or a root canal recorded as existing ends its plan; a filling ends the caries on its surfaces and a crown all caries. The line names what ended and says which caries is still recorded. A plan that was carried out does not come back with a tooth that is kept after all. An existing bridge ends the planned one; an implant keeps the crown planned on it |
| 5 | Bleeding is unknown until it is said. The percentage shows once it is known of every measured site; "no bleeding in the rest of what was measured" says it in one press, and the three states have three signs |
| 6 | An implant without a crown is drawn, with its cap above the gum; its thread begins at the bone; the explanation of a planned one opens on the bone and shows today's mouth beside the treated one. A pocket at an implant is told as one, without the 3 mm limit of a natural tooth |
| 7 | A bridge can be planned on planned implants, which it then holds; no record can be taken off that would leave it on an empty place |
| 8 | The × or the dashed ring stays on the gap under a planned bridge, and a planned implant under it has its own sign |
| 9 | An abutment is told as one. A tooth whose nerve was removed is drawn filled, and a second root canal is told as done again |
| 10 | Undo names the site and the value it took back, and says when the tooth is hidden |
| 11 | After one corrected number the entry goes back to where it stopped, past teeth left for later, and the line says "was 3, now 5". Measuring a whole tooth again runs along its side and then goes back too |
| 12 | Pockets of 6 mm or more come first, then those that got worse, then the rest |
| 13 | The view "plan" keeps existing crowns and bridges |
| 14 | Digits of Arabic and Persian keyboards are read |

For a dentist to confirm: that a new filling or crown means the caries is gone (4), and what depth is healthy at an implant (6). Still open: the touch faults on a real phone and tablet, everything under "Confusing" and "Missing", and the points where the patients lost trust, except the implant.
