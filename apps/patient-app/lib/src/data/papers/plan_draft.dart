import 'package:flutter/foundation.dart';
import 'package:patient_app/src/data/papers/plan.dart';

/// What the patient says to a treatment.
enum PlanAnswer {
  /// «أقبل».
  yes,

  /// «لا أريده».
  no,

  /// Not decided.
  open,
}

/// One question of a plan: a treatment, or the solutions for one place, of
/// which one is taken or none.
@immutable
class PlanQuestion {
  /// The question [id] about [items].
  const new(this.id, this.items);

  /// The questions of [plan], in its order.
  static List<PlanQuestion> of(TreatmentPlan plan) {
    final byId = <String, List<Treatment>>{};
    for (final item in plan.items) {
      (byId[item.groupId ?? item.id] ??= []).add(item);
    }
    return [
      for (final MapEntry(:key, :value) in byId.entries)
        PlanQuestion(key, value),
    ];
  }

  /// The group's id, or the treatment's own.
  final String id;

  /// What is asked about.
  final List<Treatment> items;

  /// The phase it stands in.
  int get phase => items.first.phase;

  /// Those that can be answered now.
  Iterable<Treatment> get askable => items.where((item) => item.mayAnswer);

  /// Whether it waits for a first answer.
  bool get waits => askable.any((item) => item.state == TreatmentState.offered);

  /// The solutions for the place that the clinic did not take off.
  List<Treatment> get solutions => [
    for (final item in items)
      if (item.state != TreatmentState.cancelled) item,
  ];

  /// Whether there are several.
  bool get isChoice => solutions.length > 1;

  /// What an answer was given on: another price, another standing or another
  /// solution beside it make it another question.
  String get _terms => [
    for (final item in items)
      [
        item.id,
        item.price.minor,
        item.price.currency,
        item.state.name,
        item.mayAnswer,
      ].join(' '),
  ].join('\n');
}

@immutable
class _Reply {
  const new(this.terms, this.answers);

  final String terms;
  final Map<String, PlanAnswer> answers;
}

/// Answers that were not sent yet. Each is remembered with the terms it was
/// given on, so that [on] a plan that changed meanwhile only the answers to
/// what did not change stand.
@immutable
class PlanDraft {
  /// Nothing said yet.
  const new() : _replies = const {};

  const new _(this._replies);

  final Map<String, _Reply> _replies;

  /// Whether nothing was said or opened again.
  bool get isEmpty => _replies.isEmpty;

  /// Whether nothing of it stands on [plan] any more.
  bool isLostOn(TreatmentPlan plan) => !isEmpty && on(plan).isEmpty;

  /// What of it still stands on [plan].
  PlanDraft on(TreatmentPlan plan) {
    final terms = {
      for (final question in PlanQuestion.of(plan))
        if (question.askable.isNotEmpty) question.id: question._terms,
    };
    return PlanDraft._({
      for (final MapEntry(:key, :value) in _replies.entries)
        if (terms[key] == value.terms) key: value,
    });
  }

  /// The answer to [item] of [question]; null while undecided.
  PlanAnswer? answerTo(PlanQuestion question, Treatment item) =>
      _replies[question.id]?.answers[item.id];

  /// Whether [question] is asked now: it waits, or was opened again.
  bool asks(PlanQuestion question) =>
      question.waits || _replies.containsKey(question.id);

  /// Whether an answer that was sent is open again on [plan].
  bool changes(TreatmentPlan plan) =>
      PlanQuestion.of(plan)
          .any((question) => !question.waits && asks(question));

  /// Whether [question] has an answer here.
  bool isTold(PlanQuestion question) =>
      _replies[question.id]?.answers.isNotEmpty ?? false;

  PlanDraft _with(PlanQuestion question, Map<String, PlanAnswer> answers) {
    final replies = {..._replies};
    // A question that waits anyway is as before once nothing is said to it.
    if (answers.isEmpty && question.waits) {
      replies.remove(question.id);
    } else {
      replies[question.id] = _Reply(question._terms, answers);
    }
    return PlanDraft._(replies);
  }

  /// Says [answer] to [item]; the same once more takes it back. Yes to one
  /// solution is no to the others.
  PlanDraft say(PlanQuestion question, Treatment item, PlanAnswer answer) {
    if (answerTo(question, item) == answer) return _with(question, const {});
    return _with(question, {
      for (final other in question.askable)
        if (other.id == item.id)
          other.id: answer
        else if (answer == PlanAnswer.yes)
          other.id: PlanAnswer.no
        else
          other.id: ?answerTo(question, other),
    });
  }

  /// Says no to every solution of [question]; once more takes it back.
  PlanDraft none(PlanQuestion question) => _with(
    question,
    isNone(question)
        ? const {}
        : {for (final item in question.askable) item.id: PlanAnswer.no},
  );

  /// Whether none of the solutions is wanted.
  bool isNone(PlanQuestion question) => question.askable.every(
    (item) => answerTo(question, item) == PlanAnswer.no,
  );

  /// Opens the answer to [question] again, as it was sent.
  PlanDraft reopen(PlanQuestion question) => _with(question, {
    for (final item in question.askable)
      if (item.state == TreatmentState.accepted)
        item.id: PlanAnswer.yes
      else if (item.state == TreatmentState.declined)
        item.id: PlanAnswer.no,
  });

  /// Leaves every answer that was sent as it was.
  PlanDraft leave(TreatmentPlan plan) => PlanDraft._({
    for (final question in PlanQuestion.of(plan))
      if (question.waits) question.id: ?_replies[question.id],
  });

  /// The questions of [plan] that are asked now, and how many have an answer.
  ({int told, int all}) countOn(TreatmentPlan plan) {
    final asked = PlanQuestion.of(plan).where(asks);
    return (told: asked.where(isTold).length, all: asked.length);
  }

  /// What is sent of [plan]: every answer, and «undecided» for all the rest
  /// that is asked, so that what the last page says is what the clinic gets.
  Map<String, PlanAnswer> answersOn(TreatmentPlan plan) => {
    for (final question in PlanQuestion.of(plan).where(asks))
      for (final item in question.askable)
        if (answerTo(question, item) case final answer?)
          item.id: answer
        else if (_replies.containsKey(question.id) ||
            item.state == TreatmentState.offered)
          item.id: PlanAnswer.open,
  };

  /// The treatments of [plan] as they would stand once this is sent.
  List<Treatment> after(TreatmentPlan plan) {
    final said = answersOn(plan);
    return [
      for (final item in plan.items)
        switch (said[item.id]) {
          null => item,
          PlanAnswer.yes => item.at(TreatmentState.accepted),
          PlanAnswer.no => item.at(TreatmentState.declined),
          PlanAnswer.open => item.at(TreatmentState.offered),
        },
    ];
  }

  /// Appointments of what was accepted and no longer is: they stand until
  /// the clinic cancels them.
  List<Booking> stillBooked(TreatmentPlan plan) {
    final stay = <String, Booking>{};
    for (final item in after(plan)) {
      final before = plan.items.firstWhere((other) => other.id == item.id);
      if (before.isTaken && !item.isTaken) {
        if (item.booking case final booking?) stay[booking.id] = booking;
      }
    }
    return stay.values.toList();
  }
}
