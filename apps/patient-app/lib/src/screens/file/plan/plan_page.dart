import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/connection_state.dart';
import 'package:patient_app/src/app/opened_paper.dart';
import 'package:patient_app/src/app/plan_answering.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/data/family/family_person.dart';
import 'package:patient_app/src/data/papers/plan.dart';
import 'package:patient_app/src/data/papers/plan_draft.dart';
import 'package:patient_app/src/screens/doctor/doctor_parts.dart';
import 'package:patient_app/src/screens/file/file_words.dart';
import 'package:patient_app/src/screens/file/plan/plan_last.dart';
import 'package:patient_app/src/screens/file/plan/plan_steps.dart';
import 'package:patient_app/src/screens/file/plan/plan_treatments.dart';
import 'package:patient_app/src/screens/file/plan/plan_words.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// «خطة العلاج» (spec B-02a, criteria 16 to 20; drawings
/// `design/screens/dental-plans/app-*`): reads it, answers it, and says what
/// became of the answer. One address: back goes a step back.
class PlanPage extends ConsumerStatefulWidget {
  /// The [plan] of the paper [id], shown by [view].
  const new({
    required this.id,
    required this.title,
    required this.plan,
    required this.view,
    required this.person,
    required this.phone,
    super.key,
  });

  /// The paper's id.
  final String id;

  /// «خطة العلاج», «خطة علاج سلمى».
  final String title;

  /// What the dentist sent, and what became of it.
  final TreatmentPlan plan;

  /// Where it comes from.
  final PaperView view;

  /// Whose it is; null while the family is unknown.
  final FamilyPerson? person;

  /// The clinic's.
  final String? phone;

  @override
  ConsumerState<PlanPage> createState() => _PlanPageState();
}

class _PlanPageState extends ConsumerState<PlanPage> {
  PlanAnsweringNotifier get _answering =>
      ref.read(planAnsweringProvider(widget.id).notifier);

  void _back() {
    if (!_answering.back()) goBack(context, fallback: Routes.file);
  }

  @override
  Widget build(BuildContext context) {
    final answering = ref.watch(planAnsweringProvider(widget.id));
    final plan = widget.plan;
    switch (answering.step) {
      case PlanStep.last:
        return PlanLastPage(
          id: widget.id,
          plan: plan,
          answering: answering,
          person: widget.person,
          onBack: _back,
        );
      case PlanStep.lock:
        return PlanLockPage(id: widget.id, onBack: _back);
      case PlanStep.refused:
        return PlanRefusedPage(
          id: widget.id,
          title: widget.title,
          plan: plan,
          answering: answering,
          phone: widget.phone,
          onBack: _back,
        );
      case PlanStep.sent:
        return PlanSentPage(
          title: widget.title,
          plan: plan,
          stillBooked: answering.stillBooked,
          phone: widget.phone,
          onPlan: _answering.read,
        );
      case PlanStep.reading:
        return _reading(context, answering);
    }
  }

  Widget _reading(BuildContext context, PlanAnswering answering) {
    final words = context.words;
    final plan = widget.plan;
    final online = ref.watch(onlineProvider);
    final draft = answering.draft.on(plan);
    final isRefused = answering.refusal == PlanRefusal.clinic;
    final canAnswer = online && plan.mayAnswer && !isRefused;
    final count = draft.countOn(plan);
    final questions = PlanQuestion.of(plan);
    final band = words.planBand(
      plan,
      draft,
      person: widget.person,
      kept: answering.kept,
      unsure: answering.unsure,
      isRefused: isRefused,
    );
    return AppPage(
      title: widget.title,
      fallback: Routes.file,
      // Leaving counts as back: a refusal of today is not one of tomorrow.
      onBack: isRefused ? _back : null,
      footFollows: true,
      band: [
        words.savedBand(widget.view.savedAt, ref.watch(nowProvider)()),
        words.patientPlanOfflineSuffix,
      ].join(' '),
      foot: [
        if (canAnswer && count.all > 0) ...[
          Say.small(
            count.told == 0
                ? words.patientPlanFootHint
                : answering.unsure
                ? words.patientPlanFootUnsure
                : words.patientPlanFootTold(
                    told: ltr('${count.told}'),
                    all: ltr('${count.all}'),
                  ),
            centred: true,
          ),
          MainButton(
            words.patientPlanReview,
            // An answer that was sent may go back to undecided by itself.
            count.told == 0 && !draft.changes(plan) ? null : _answering.review,
          ),
          if (draft.changes(plan))
            MainButton.second(words.patientPlanLeaveAsIs, _answering.leave),
        ] else if (!online && count.told > 0)
          Say.small(
            answering.unsure
                ? words.patientPlanFootUnsureOffline
                : words.patientPlanOfflineKept,
            centred: true,
          ),
      ],
      children: [
        Stacked(
          gap: context.shifa.spacing.space2,
          children: [
            Say.quiet('${plan.doctorName} · ${plan.clinicName}'),
            if (_validity(plan) case final line?) Say(line),
          ],
        ),
        if (band case (:final tone, :final text))
          ShifaNotice(
            tone: tone,
            title: text,
            action: _bandAction(plan, isRefused: isRefused),
          ),
        for (final (place, name) in plan.phases.indexed)
          if (questions.where((question) => question.phase == place).toList()
              case final asked when asked.isNotEmpty)
            PlanPhase(
              title: words.planPhase(name, place),
              questions: asked,
              draft: draft,
              answering: canAnswer ? _answering : null,
            ),
        for (final sum in words.planSums(plan, draft))
          ShifaPlanSum(label: sum.label, amounts: sum.amounts, note: sum.note),
        Say.small(
          canAnswer && count.all > 0
              ? words.patientPlanAskNote
              : words.patientPlanPricesNote,
        ),
      ],
    );
  }

  /// The last day, while something can still be said yes to.
  String? _validity(TreatmentPlan plan) {
    final waits = plan.items.any(
      (item) => item.state == TreatmentState.offered,
    );
    if (!waits || plan.state != PlanState.open) return null;
    final words = context.words;
    final date = words.planDay(plan.validUntil);
    return plan.items.any((item) => item.isTaken)
        ? words.patientPlanRestValidUntil(date: date)
        : words.patientPlanValidUntil(date: date);
  }

  /// What the band's words ask for: a call, or the proof of the number.
  Widget? _bandAction(TreatmentPlan plan, {required bool isRefused}) {
    final words = context.words;
    final isStanding = switch (plan.state) {
      PlanState.open || PlanState.answered => true,
      _ => false,
    };
    final isOver = switch (plan.state) {
      PlanState.expired || PlanState.newerNotSent => true,
      // All answered, and no longer to be changed here: its last day is over,
      // or what is left of it is on an invoice.
      PlanState.answered =>
        !plan.mayAnswer &&
            (plan.whyNot == null || plan.whyNot == PlanWhyNot.expired),
      _ => false,
    };
    if (plan.whyNot == PlanWhyNot.phoneUnproven && isStanding) {
      return ShifaButton(
        label: words.patientAppProveGo,
        variant: ShifaButtonVariant.primary,
        onPressed: () => unawaited(context.push(Routes.phoneProof)),
      );
    }
    final phone = widget.phone;
    if (phone != null &&
        (isRefused || isOver || plan.whyNot == PlanWhyNot.callClinic)) {
      return ShifaButton(
        label: words.patientPlanCallClinic,
        icon: const ShifaGlyph(ShifaGlyphs.phone),
        onPressed: () => unawaited(dial(ref, phone)),
      );
    }
    return null;
  }
}
