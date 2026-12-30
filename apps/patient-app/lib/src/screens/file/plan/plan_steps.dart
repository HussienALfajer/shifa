import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/app/plan_answering.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/core/clinic_time.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/data/papers/plan.dart';
import 'package:patient_app/src/screens/doctor/doctor_parts.dart';
import 'package:patient_app/src/screens/file/plan/plan_words.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// «نتأكد أنك أنت»: whoever locked the file proves it once more before an
/// answer goes out (criterion 20).
class PlanLockPage extends ConsumerWidget {
  /// Before the answer to the paper [id] is sent.
  const new({required this.id, required this.onBack, super.key});

  /// The paper's id.
  final String id;

  /// To the last page.
  final VoidCallback onBack;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    return AppPage(
      title: words.patientPlanLockTitle,
      onBack: onBack,
      centred: true,
      foot: [
        MainButton(
          words.patientPlanLockGo,
          () => unawaited(
            ref
                .read(planAnsweringProvider(id).notifier)
                .prove(words.patientPlanLockReason),
          ),
        ),
      ],
      children: [
        ShifaEmptyState(
          glyph: ShifaGlyphs.fingerprint,
          title: words.patientPlanLockHead,
          text: words.patientPlanLockText,
        ),
      ],
    );
  }
}

/// «لم يُرسل ردك»: why, and the plan as it stands now.
class PlanRefusedPage extends ConsumerWidget {
  /// Why [answering] was refused.
  const new({
    required this.id,
    required this.title,
    required this.plan,
    required this.answering,
    required this.phone,
    required this.onBack,
    super.key,
  });

  /// The paper's id.
  final String id;

  /// The plan's.
  final String title;

  /// As it stands now.
  final TreatmentPlan plan;

  /// With its refusal.
  final PlanAnswering answering;

  /// The clinic's.
  final String? phone;

  /// To the plan.
  final VoidCallback onBack;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final why = answering.refusal!;
    final phone = this.phone;
    // Something is left to look at again and send.
    final isNewer = switch (why) {
      PlanRefusal.changed ||
      PlanRefusal.stale ||
      PlanRefusal.arrived ||
      PlanRefusal.done ||
      PlanRefusal.charged => plan.mayAnswer,
      _ => false,
    };
    final show = switch (why) {
      PlanRefusal.arrived when isNewer => words.patientPlanShowChange,
      _ => isNewer ? words.patientPlanShowNewest : words.patientPlanShowPlan,
    };
    final callsFirst = why == PlanRefusal.clinic && phone != null;
    final calls = switch (why) {
      PlanRefusal.clinic ||
      PlanRefusal.expired ||
      PlanRefusal.newerNotSent => true,
      PlanRefusal.arrived => !isNewer,
      _ => false,
    };
    return AppPage(
      title: title,
      onBack: onBack,
      centred: true,
      footFollows: true,
      foot: [
        if (callsFirst) ...[
          MainButton(
            words.patientPlanCallClinic,
            () => unawaited(dial(ref, phone)),
            glyph: ShifaGlyphs.phone,
          ),
          MainButton.second(show, onBack),
        ] else ...[
          MainButton(show, onBack),
          if (calls && phone != null) _Call(phone),
        ],
      ],
      children: [
        Semantics(
          liveRegion: true,
          child: ShifaEmptyState(
            glyph: ShifaGlyphs.info,
            title: why == PlanRefusal.arrived
                ? words.patientPlanArrivedTitle
                : words.patientPlanRefusedTitle,
            text: switch (why) {
              PlanRefusal.changed => words.patientPlanRefusedChanged,
              PlanRefusal.stale => words.patientPlanRefusedStale,
              PlanRefusal.arrived =>
                isNewer
                    ? words.patientPlanArrivedText
                    : words.patientPlanArrivedOver,
              PlanRefusal.expired => words.patientPlanRefusedExpired(
                date: words.planDay(plan.validUntil),
              ),
              PlanRefusal.newerNotSent => words.patientPlanRefusedNewer,
              PlanRefusal.stopped => words.patientPlanRefusedStopped,
              PlanRefusal.done => words.patientPlanRefusedDone,
              PlanRefusal.charged => words.patientPlanRefusedCharged,
              PlanRefusal.clinic => words.patientPlanRefusedClinic,
              PlanRefusal.reader => words.patientPlanRefusedReader,
            },
          ),
        ),
      ],
    );
  }
}

class _Call extends ConsumerWidget {
  const new(this.phone);

  final String phone;

  @override
  Widget build(BuildContext context, WidgetRef ref) => MainButton.second(
    context.words.patientPlanCallClinic,
    () => unawaited(dial(ref, phone)),
    glyph: ShifaGlyphs.phone,
  );
}

/// «وصل ردك إلى العيادة», and what that does not do.
class PlanSentPage extends StatelessWidget {
  /// After the answer to [plan].
  const new({
    required this.title,
    required this.plan,
    required this.stillBooked,
    required this.phone,
    required this.onPlan,
    super.key,
  });

  /// The plan's.
  final String title;

  /// As the answer left it.
  final TreatmentPlan plan;

  /// Appointments of what was taken back.
  final List<Booking> stillBooked;

  /// The clinic's, where the next step is a call.
  final String? phone;

  /// Back to the plan.
  final VoidCallback onPlan;

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    return AppPage(
      title: title,
      fallback: Routes.file,
      onBack: onPlan,
      centred: true,
      footFollows: true,
      foot: [
        MainButton(words.patientPlanShowPlan, onPlan),
        if (phone case final phone? when stillBooked.isNotEmpty || _hasAccepted)
          _Call(phone),
      ],
      children: [
        Semantics(
          liveRegion: true,
          child: ShifaEmptyState(
            glyph: ShifaGlyphs.success,
            title: words.patientPlanSentTitle,
            text: _text(context),
          ),
        ),
      ],
    );
  }

  bool get _hasAccepted =>
      plan.items.any((item) => item.state == TreatmentState.accepted);

  String _text(BuildContext context) {
    final words = context.words;
    if (stillBooked.isNotEmpty) {
      return [
        for (final booking in stillBooked)
          words.patientPlanSentBooked(
            date: words.planDay(clinicTime(booking.startsAt)),
            time: ltr(clockText(clinicTime(booking.startsAt))),
          ),
      ].join('\n');
    }
    if (_hasAccepted) {
      return words.patientPlanSentSome;
    }
    final until = words.planDay(plan.validUntil);
    // What was done already is no «nothing».
    final hasDone = plan.items.any((item) => item.isTaken);
    if (plan.items.any((item) => item.state == TreatmentState.offered)) {
      return hasDone
          ? words.patientPlanSentRestOpen(date: until)
          : words.patientPlanSentOpen(date: until);
    }
    return hasDone ? words.patientPlanSentRest : words.patientPlanSentNone;
  }
}
