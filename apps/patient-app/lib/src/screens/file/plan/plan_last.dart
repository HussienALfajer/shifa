import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/app/plan_answering.dart';
import 'package:patient_app/src/core/clinic_time.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/data/family/family_person.dart';
import 'package:patient_app/src/data/papers/plan.dart';
import 'package:patient_app/src/data/papers/plan_draft.dart';
import 'package:patient_app/src/screens/file/plan/plan_words.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// «راجع ردك»: what is accepted with its sum, what is not, what stays open,
/// and what the button does not do (criterion 18). What it says is what is
/// sent.
class PlanLastPage extends ConsumerWidget {
  /// The answer [answering] to [plan].
  const new({
    required this.id,
    required this.plan,
    required this.answering,
    required this.person,
    required this.onBack,
    super.key,
  });

  /// The paper's id.
  final String id;

  /// What is answered.
  final TreatmentPlan plan;

  /// The answer, and whether it is under way.
  final PlanAnswering answering;

  /// Whose plan it is.
  final FamilyPerson? person;

  /// To the plan.
  final VoidCallback onBack;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final draft = answering.draft.on(plan);
    final said = draft.answersOn(plan);
    final questions = PlanQuestion.of(plan);
    List<Treatment> saying(PlanAnswer answer) => [
      for (final item in plan.items)
        if (said[item.id] == answer) item,
    ];
    final yes = saying(PlanAnswer.yes);
    // The other solutions of a place that was answered are no answer of
    // their own.
    final no = saying(PlanAnswer.no).where((item) {
      final question = questions.firstWhere((q) => q.items.contains(item));
      return !question.items.any((other) => said[other.id] == PlanAnswer.yes);
    });
    final later = saying(PlanAnswer.open);
    final other = person != null && !person!.isHolder ? person : null;
    final sending = answering.sending;
    final unsent = answering.unsent;
    final stillBooked = draft.stillBooked(plan);
    return AppPage(
      title: words.patientPlanLastTitle,
      onBack: onBack,
      footFollows: true,
      foot: [
        if (unsent != null)
          ShifaNotice(
            tone: ShifaStatusTone.warning,
            title: switch (unsent) {
              PlanUnsent.lost => words.patientPlanLost,
              PlanUnsent.offline => words.patientPlanUnsent,
              PlanUnsent.failed => words.patientPlanFailed,
              PlanUnsent.tooMany => words.patientPlanTooMany,
              PlanUnsent.locked => words.patientPlanLockFailed,
            },
          ),
        MainButton(
          unsent == null || unsent == PlanUnsent.locked
              ? words.patientPlanSend
              : words.patientPlanSendAgain,
          () =>
              unawaited(ref.read(planAnsweringProvider(id).notifier).confirm()),
          busy: sending,
        ),
        MainButton.second(words.patientPlanBackToEdit, sending ? null : onBack),
      ],
      children: [
        if (other != null)
          Say(words.patientPlanLastFor(name: other.name.given)),
        if (yes.isNotEmpty) ...[
          _Group(
            title: other == null
                ? words.patientPlanLastYes
                : other.female
                ? words.patientPlanLastYesForHer
                : words.patientPlanLastYesFor,
            items: yes,
            isPriced: true,
          ),
          ShifaPlanSum(
            label: words.hasEarlier(plan, draft)
                ? words.patientPlanSumLastNow
                : words.patientPlanSumLast,
            amounts: [for (final sum in sumsOf(yes)) words.planPrice(sum)],
          ),
        ],
        if (no.isNotEmpty) _Group(title: words.patientPlanLastNo, items: no),
        if (later.isNotEmpty)
          Stacked(
            children: [
              _Group(title: words.patientPlanLastLater, items: later),
              Say.small(
                words.patientPlanLastLaterUntil(
                  date: words.planDay(plan.validUntil),
                ),
              ),
            ],
          ),
        for (final booking in stillBooked)
          ShifaNotice(
            tone: ShifaStatusTone.warning,
            title: _booked(context, booking, isOwn: other == null),
          ),
        ShifaCard(
          padding: context.shifa.spacing.space4,
          child: ShifaFacts(
            facts: [
              ShifaFact(ShifaGlyphs.banknote, words.patientPlanLastNothingPaid),
              ShifaFact(
                ShifaGlyphs.calendar,
                stillBooked.isEmpty
                    ? words.patientPlanLastNothingBooked
                    : words.patientPlanLastNothingNewBooked,
              ),
              ShifaFact(ShifaGlyphs.document, words.patientPlanLastNoConsent),
            ],
          ),
        ),
      ],
    );
  }

  static String _booked(
    BuildContext context,
    Booking booking, {
    required bool isOwn,
  }) {
    final words = context.words;
    final at = clinicTime(booking.startsAt);
    final date = words.planDay(at);
    final time = ltr(clockText(at));
    return isOwn
        ? words.patientPlanLastBooked(date: date, time: time)
        : words.patientPlanLastBookedFor(date: date, time: time);
  }
}

class _Group extends StatelessWidget {
  const new({required this.title, required this.items, this.isPriced = false});

  final String title;
  final Iterable<Treatment> items;
  final bool isPriced;

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    return Stacked(
      gap: context.shifa.spacing.space2,
      children: [
        Say.heading(title),
        ShifaPlanLines(
          lines: [
            for (final item in items)
              (
                title: item.plain,
                place: [
                  words.planPlace(item),
                  // Few know a tooth by its number.
                  if (item.teeth case [final one]) one.words,
                ].join(' · '),
                price: isPriced ? words.planPrice(item.price) : null,
              ),
          ],
        ),
      ],
    );
  }
}
