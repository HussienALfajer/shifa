import 'package:patient_app/src/core/clinic_time.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/data/family/family_person.dart';
import 'package:patient_app/src/data/papers/plan.dart';
import 'package:patient_app/src/data/papers/plan_draft.dart';
import 'package:patient_app/src/l10n/generated/app_words.dart';
import 'package:patient_app/src/screens/doctor/doctor_words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// The age from which people answer for themselves (spec A-11b).
final String _ofAge = ltr('18');

/// What the app says of treatment plans.
extension PlanWords on AppWords {
  /// «60 دولار».
  String planPrice(Price price) => amount(price.minor, price.currency);

  /// «28/1/2027».
  String planDay(DateTime day) => ltr(dateText(day));

  /// «المرحلة الأولى: العاجل»; a name that says it is a phase already is not
  /// told so twice, as on the paper.
  String planPhase(String? name, int place) {
    final nth = patientPlanPhaseNth(
      nth: 'p${place + 1}',
      number: ltr('${place + 1}'),
    );
    if (name == null) return nth;
    // The dentist's own word, compared as it is written on the paper.
    if (name.startsWith(nth.split(' ').first)) return name;
    return patientPlanPhaseNamed(phase: nth, name: name);
  }

  /// «السن 46», «الأسنان 35، 36، 37», «الفم كله».
  String planPlace(Treatment item) => switch (item.teeth) {
    [] => item.place ?? '',
    [final one] => patientPlanTooth(number: ltr('${one.number}')),
    final many => patientPlanTeeth(
      numbers: many.map((tooth) => ltr('${tooth.number}')).join('، '),
    ),
  };

  /// «السن 46، ضرس تحت، يمينك · معالجة لبّية لرحى».
  String planDetail(Treatment item) => [
    planPlace(item),
    if (item.teeth case [final one]) one.words,
    item.name,
  ].where((part) => part.isNotEmpty).join(' · ');

  /// «قبل الحسم 120 دولار».
  String? planBefore(Treatment item) => switch (item.before) {
    null => null,
    final before => patientPlanBeforeDiscount(price: planPrice(before)),
  };

  /// What stands under a treatment; [chosen] is an answer that was not sent
  /// and has no buttons now.
  List<ShifaTreatmentNote> planNotes(Treatment item, {PlanAnswer? chosen}) {
    const good = ShifaTreatmentTone.good;
    const changed = ShifaTreatmentTone.changed;
    return [
      if (item.recommended && item.state != TreatmentState.cancelled)
        ShifaTreatmentNote(patientPlanRecommended),
      ...switch (item.state) {
        TreatmentState.offered => const [],
        TreatmentState.accepted => [
          ShifaTreatmentNote(patientPlanAccepted, tone: good),
        ],
        TreatmentState.declined => [ShifaTreatmentNote(patientPlanDeclined)],
        TreatmentState.expired => [ShifaTreatmentNote(patientPlanExpiredItem)],
        TreatmentState.cancelled => [ShifaTreatmentNote(patientPlanCancelled)],
        TreatmentState.done => [
          ShifaTreatmentNote(
            switch (item.doneOn) {
              null => patientPlanDone,
              final day => patientPlanDoneOn(date: planDay(day)),
            },
            tone: good,
            checked: true,
          ),
        ],
      },
      if (switch (chosen) {
            PlanAnswer.yes => patientPlanYes,
            PlanAnswer.no => patientPlanNo,
            PlanAnswer.open || null => null,
          }
          case final answer?)
        ShifaTreatmentNote(patientPlanChosen(answer: answer), tone: changed),
      if (item.charged && item.state != TreatmentState.done)
        ShifaTreatmentNote(patientPlanCharged),
      if (item.isNew) ShifaTreatmentNote(patientPlanMarkNew, tone: changed),
      if (item.was case final was?)
        ShifaTreatmentNote(
          patientPlanMarkPrice(was: planPrice(was), now: planPrice(item.price)),
          tone: changed,
        ),
      if (item.booking case final booking?)
        ShifaTreatmentNote(
          patientPlanBookedAt(
            date: planDay(clinicTime(booking.startsAt)),
            time: ltr(clockText(clinicTime(booking.startsAt))),
          ),
        ),
    ];
  }

  /// What stands above the plan: how it is, and what the reader can do about
  /// it. Null when the prices and the buttons say it all.
  ({ShifaStatusTone tone, String text})? planBand(
    TreatmentPlan plan,
    PlanDraft draft, {
    required FamilyPerson? person,
    required bool kept,
    bool unsure = false,
    bool isRefused = false,
  }) {
    const info = ShifaStatusTone.info;
    const warning = ShifaStatusTone.warning;
    const success = ShifaStatusTone.success;
    final sex = person?.female ?? false ? 'f' : 'm';
    final name = person?.name.given ?? '';
    final until = planDay(plan.validUntil);
    bool has(TreatmentState state) =>
        plan.items.any((item) => item.state == state);
    final waits = has(TreatmentState.offered);
    switch (plan.state) {
      case PlanState.stopped:
        return (
          tone: warning,
          text: has(TreatmentState.done)
              ? patientPlanBandStoppedDone
              : patientPlanBandStopped,
        );
      case PlanState.newerNotSent:
        return (tone: warning, text: patientPlanBandNewer);
      case PlanState.completed:
        return (tone: success, text: patientPlanBandCompleted);
      case PlanState.expired:
        return (
          tone: warning,
          text: plan.items.any((item) => item.isTaken)
              ? patientPlanBandPartExpired(date: until)
              : patientPlanBandExpired(date: until),
        );
      case PlanState.open || PlanState.answered:
        break;
    }
    switch (plan.whyNot) {
      case PlanWhyNot.otherAdult:
        return (tone: info, text: patientPlanBandOther(sex: sex, name: name));
      case PlanWhyNot.guardianNeeded:
        return (
          tone: info,
          text: person == null || person.isHolder
              ? patientPlanBandGuardianSelf(age: _ofAge)
              : patientPlanBandGuardianChild(sex: sex, name: name),
        );
      case PlanWhyNot.callClinic:
        return (tone: warning, text: patientPlanBandCallClinic);
      case PlanWhyNot.phoneUnproven:
        return (tone: warning, text: patientPlanBandUnproven);
      case PlanWhyNot.expired ||
          PlanWhyNot.newerNotSent ||
          PlanWhyNot.stopped ||
          null:
        break;
    }
    if (isRefused) return (tone: warning, text: patientPlanBandCallClinic);
    if (kept && !draft.isEmpty) {
      return (
        tone: info,
        text: unsure ? patientPlanBandKeptUnsure : patientPlanBandKept,
      );
    }
    if (draft.changes(plan)) {
      return (tone: info, text: patientPlanBandChanging);
    }
    if (!waits) {
      return (
        tone: success,
        text: plan.mayAnswer ? patientPlanBandSent : patientPlanBandSentOver,
      );
    }
    if (plan.again) {
      return (
        tone: info,
        text: plan.items.any((item) => item.isTaken)
            ? patientPlanBandAgainAccepted
            : patientPlanBandAgain,
      );
    }
    if (person != null && !person.isHolder) {
      return (
        tone: info,
        text: patientPlanBandChild(sex: sex, name: name, age: _ofAge),
      );
    }
    return null;
  }

  /// Whether something that was accepted before stands beside the answer.
  bool hasEarlier(TreatmentPlan plan, PlanDraft draft) {
    final said = draft.answersOn(plan);
    return plan.items.any((item) => item.isTaken && !said.containsKey(item.id));
  }

  /// The sums under the plan: what was accepted and what still waits are
  /// two, for the second is not owed.
  List<({String label, List<String> amounts, String? note})> planSums(
    TreatmentPlan plan,
    PlanDraft draft,
  ) {
    final counted = countedOf(draft.after(plan));
    final taken = counted.where((item) => item.isTaken).toList();
    final waits = counted.where((item) => !item.isTaken).toList();
    List<String> amounts(Iterable<Treatment> items) => [
      for (final sum in sumsOf(items)) planPrice(sum),
    ];
    if (plan.state == PlanState.stopped) {
      final done = [
        for (final item in taken)
          if (item.state == TreatmentState.done) item,
      ];
      return [
        if (done.isNotEmpty)
          (label: patientPlanSumDone, amounts: amounts(done), note: null),
      ];
    }
    final says = draft.answersOn(plan).values.contains(PlanAnswer.yes);
    // Beside an offer that stands, another may be over.
    final over = [
      for (final item in waits)
        if (item.state == TreatmentState.expired) item,
    ];
    final open = [
      for (final item in waits)
        if (item.state != TreatmentState.expired) item,
    ];
    // Work may be done without a yes of theirs: it is never told as accepted.
    final hasDone = taken.any((item) => item.state == TreatmentState.done);
    final allDone = taken.every((item) => item.state == TreatmentState.done);
    final isWhole = taken.isEmpty && (over.isEmpty || open.isEmpty);
    return [
      if (taken.isNotEmpty)
        (
          label: switch ((says, hasDone)) {
            (false, false) => patientPlanSumAccepted,
            (false, true) => allDone ? patientPlanSumDone : patientPlanSumTaken,
            (true, true) => patientPlanSumTakenWithNow,
            (true, false) =>
              hasEarlier(plan, draft)
                  ? patientPlanSumWithNow
                  : patientPlanSumAccepting,
          },
          amounts: amounts(taken),
          note: null,
        ),
      for (final (label, items) in [
        (patientPlanSumWaiting, open),
        (patientPlanSumExpired, over),
      ])
        if (items.isNotEmpty)
          (
            label: isWhole ? patientPlanSumPlan : label,
            amounts: amounts(items),
            note: items.any((item) => item.groupId != null)
                ? patientPlanSumNote
                : null,
          ),
    ];
  }
}
