import 'package:api_client_dart/api_client_dart.dart' as api;
import 'package:flutter/foundation.dart';

/// Where a treatment of a plan stands.
enum TreatmentState {
  /// Waits for an answer.
  offered,

  /// The patient said yes.
  accepted,

  /// The patient said no.
  declined,

  /// Its offer is over, unanswered.
  expired,

  /// Made.
  done,

  /// The clinic took it off.
  cancelled,
}

/// Where the whole plan stands.
enum PlanState {
  /// Something in it waits for an answer.
  open,

  /// Everything was answered.
  answered,

  /// Everything that was accepted is made.
  completed,

  /// Its offer is over.
  expired,

  /// The clinic changed it and has not sent that yet.
  newerNotSent,

  /// The clinic stopped it.
  stopped,
}

/// Why nothing of a plan can be answered here.
enum PlanWhyNot {
  /// Of an adult who answers from their own phone.
  otherAdult,

  /// A holder under 18, or a child that somebody else than a parent added.
  guardianNeeded,

  /// Only a clinic confirmed this phone's number.
  phoneUnproven,

  /// The clinic takes no answers from the app now.
  callClinic,

  /// See [PlanState.expired].
  expired,

  /// See [PlanState.newerNotSent].
  newerNotSent,

  /// See [PlanState.stopped].
  stopped,
}

/// An amount in one currency; two currencies are never added.
@immutable
class Price {
  /// [minor] hundredths of [currency].
  const new(this.minor, this.currency);

  /// From the server's model.
  factory of(api.Money money) =>
      Price(int.parse(money.minor), money.currency.toJson());

  /// Hundredths.
  final int minor;

  /// «SYP», «TRY», «USD».
  final String currency;

  @override
  bool operator ==(Object other) =>
      other is Price && other.minor == minor && other.currency == currency;

  @override
  int get hashCode => Object.hash(minor, currency);
}

/// The appointment a treatment is booked for.
typedef Booking = ({String id, DateTime startsAt});

/// A treatment of a plan.
@immutable
class Treatment {
  /// The treatment [id].
  const new({
    required this.id,
    required this.plain,
    required this.name,
    required this.phase,
    required this.price,
    required this.state,
    this.teeth = const [],
    this.place,
    this.before,
    this.groupId,
    this.recommended = false,
    this.doneOn,
    this.charged = false,
    this.isNew = false,
    this.was,
    this.booking,
    this.mayAnswer = false,
  });

  /// From the server's model.
  factory of(api.PlanCopyItem item) => Treatment(
    id: item.id,
    plain: item.plain,
    name: item.name,
    teeth: [for (final t in item.teeth) (number: t.tooth, words: t.words)],
    place: item.place,
    phase: item.phase,
    price: Price.of(item.net),
    before: switch (item.before) {
      null => null,
      final before => Price.of(before),
    },
    groupId: item.choice?.groupId,
    recommended: item.choice?.recommended ?? false,
    state: switch (item.state) {
      api.PlanCopyItemState.offered => TreatmentState.offered,
      api.PlanCopyItemState.accepted => TreatmentState.accepted,
      api.PlanCopyItemState.declined => TreatmentState.declined,
      api.PlanCopyItemState.expired => TreatmentState.expired,
      api.PlanCopyItemState.done => TreatmentState.done,
      api.PlanCopyItemState.cancelled => TreatmentState.cancelled,
    },
    doneOn: switch (item.doneOn) {
      null => null,
      final day => _dayOf(day),
    },
    charged: item.charged,
    isNew: item.mark?.kind == api.PlanCopyMarkKind.valueNew,
    was: switch (item.mark?.was) {
      null => null,
      final was => Price.of(was),
    },
    booking: switch (item.appointment) {
      null => null,
      final it => (id: it.id, startsAt: it.startsAt),
    },
    mayAnswer: item.mayAnswer,
  );

  /// Its id.
  final String id;

  /// «سحب عصب»: what the patient reads first.
  final String plain;

  /// What the clinic calls it.
  final String name;

  /// The teeth it is on, each with its place in words.
  final List<({int number, String words})> teeth;

  /// «الفم كله»; null on teeth.
  final String? place;

  /// Its place among the plan's phases.
  final int phase;

  /// What it costs in the end.
  final Price price;

  /// What it cost before the discount.
  final Price? before;

  /// Shared by the solutions for one place, of which one is taken.
  final String? groupId;

  /// The solution the dentist suggests.
  final bool recommended;

  /// Where it stands.
  final TreatmentState state;

  /// The clinic's day it was made.
  final DateTime? doneOn;

  /// It is on an invoice: the answer to it is over.
  final bool charged;

  /// Not in the offer the patient had before this one.
  final bool isNew;

  /// Its price in that offer, when it was another.
  final Price? was;

  /// Its standing appointment, also after it was taken back.
  final Booking? booking;

  /// Whether it can be answered, or answered again, now.
  final bool mayAnswer;

  /// Whether the patient said yes to it, or it is made already.
  bool get isTaken =>
      state == TreatmentState.accepted || state == TreatmentState.done;

  /// Whether it no longer waits for anything and costs nothing.
  bool get isOut =>
      state == TreatmentState.declined || state == TreatmentState.cancelled;

  /// The same treatment standing at [state].
  Treatment at(TreatmentState state) => Treatment(
    id: id,
    plain: plain,
    name: name,
    teeth: teeth,
    place: place,
    phase: phase,
    price: price,
    before: before,
    groupId: groupId,
    recommended: recommended,
    state: state,
    doneOn: doneOn,
    charged: charged,
    isNew: isNew,
    was: was,
    booking: booking,
    mayAnswer: mayAnswer,
  );
}

/// «خطة العلاج» as the dentist sent it, with what became of it.
@immutable
class TreatmentPlan {
  /// The offer [offerNumber] with its [items].
  const new({
    required this.offerNumber,
    required this.answersVersion,
    required this.clinicName,
    required this.doctorName,
    required this.validUntil,
    required this.phases,
    required this.items,
    this.again = false,
    this.state = PlanState.open,
    this.mayAnswer = false,
    this.whyNot,
  });

  /// From the server's model.
  factory of(api.PlanCopy copy) => TreatmentPlan(
    offerNumber: copy.offerNumber,
    answersVersion: copy.answersVersion,
    clinicName: copy.clinicName,
    doctorName: copy.doctorName,
    validUntil: _dayOf(copy.validUntil),
    phases: [for (final phase in copy.phases) phase.name],
    items: [for (final item in copy.items) Treatment.of(item)],
    again: copy.again,
    state: switch (copy.state) {
      api.PlanCopyState.open => PlanState.open,
      api.PlanCopyState.answered => PlanState.answered,
      api.PlanCopyState.completed => PlanState.completed,
      api.PlanCopyState.expired => PlanState.expired,
      api.PlanCopyState.newerNotSent => PlanState.newerNotSent,
      api.PlanCopyState.stopped => PlanState.stopped,
    },
    mayAnswer: copy.mayAnswer,
    whyNot: switch (copy.whyNot) {
      null => null,
      api.PlanCopyWhyNot.otherAdult => PlanWhyNot.otherAdult,
      api.PlanCopyWhyNot.guardianNeeded => PlanWhyNot.guardianNeeded,
      api.PlanCopyWhyNot.phoneUnproven => PlanWhyNot.phoneUnproven,
      api.PlanCopyWhyNot.callClinic => PlanWhyNot.callClinic,
      api.PlanCopyWhyNot.expired => PlanWhyNot.expired,
      api.PlanCopyWhyNot.newerNotSent => PlanWhyNot.newerNotSent,
      api.PlanCopyWhyNot.stopped => PlanWhyNot.stopped,
    },
  );

  /// The number on the paper: sent back with an answer.
  final String offerNumber;

  /// Counts the answers: sent back with the next one.
  final int answersVersion;

  /// Where it is made.
  final String clinicName;

  /// Who wrote it.
  final String doctorName;

  /// The last day of the offer, itself included; only its date is meant.
  final DateTime validUntil;

  /// The phases' names; one without a name is called by its place.
  final List<String?> phases;

  /// The treatments, in the dentist's order.
  final List<Treatment> items;

  /// Whether the patient had an earlier offer of this plan.
  final bool again;

  /// Where it stands.
  final PlanState state;

  /// Whether anything in it can be answered now.
  final bool mayAnswer;

  /// Why not, when that is not said by [state] alone.
  final PlanWhyNot? whyNot;

  /// Whether [other] is this offer with the same answers.
  bool isSameAs(TreatmentPlan other) =>
      offerNumber == other.offerNumber &&
      answersVersion == other.answersVersion;
}

/// What counts in the sums of [items]: of several solutions for one place
/// the taken one, and until then the suggested one (the clinic's own rule,
/// `packages/dental-plans/src/amounts.ts`).
List<Treatment> countedOf(List<Treatment> items) {
  final alive = [
    for (final item in items)
      if (!item.isOut) item,
  ];
  bool counts(Treatment item) {
    if (item.groupId == null) return true;
    final group = alive.where((other) => other.groupId == item.groupId);
    // Two of them made: both count.
    if (group.any((other) => other.isTaken)) return item.isTaken;
    final suggested = group.where((other) => other.recommended).firstOrNull;
    return (suggested ?? group.first).id == item.id;
  }

  return [
    for (final item in alive)
      if (counts(item)) item,
  ];
}

/// The sum of [items] in each currency there is, dollars last as the clinic
/// writes them.
List<Price> sumsOf(Iterable<Treatment> items) {
  const order = ['SYP', 'TRY', 'USD'];
  final sums = <String, int>{};
  for (final Treatment(:price) in items) {
    sums.update(
      price.currency,
      (sum) => sum + price.minor,
      ifAbsent: () => price.minor,
    );
  }
  return [
    for (final currency in order)
      if (sums[currency] case final sum?) Price(sum, currency),
  ];
}

DateTime _dayOf(String date) => DateTime.parse('${date}T00:00:00Z');
