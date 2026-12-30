import 'package:flutter/widgets.dart';
import 'package:patient_app/src/app/plan_answering.dart';
import 'package:patient_app/src/data/papers/plan.dart';
import 'package:patient_app/src/data/papers/plan_draft.dart';
import 'package:patient_app/src/screens/file/plan/plan_words.dart';
import 'package:patient_app/src/screens/parts.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// A phase of a plan: its treatments, and the places with several solutions
/// as one question each.
class PlanPhase extends StatelessWidget {
  /// The [questions] under [title].
  const new({
    required this.title,
    required this.questions,
    required this.draft,
    required this.answering,
    super.key,
  });

  /// «المرحلة الأولى: العاجل».
  final String title;

  /// In the dentist's order.
  final List<PlanQuestion> questions;

  /// What was said and not sent.
  final PlanDraft draft;

  /// Takes the answers; null where the plan is only read.
  final PlanAnsweringNotifier? answering;

  @override
  Widget build(BuildContext context) => Stacked(
    children: [
      Say.heading(title),
      for (final question in questions)
        if (question.isChoice)
          _Choice(question, draft: draft, answering: answering)
        else
          for (final item in question.items) _card(context, question, item),
    ],
  );

  Widget _card(BuildContext context, PlanQuestion question, Treatment item) {
    final words = context.words;
    final answering = this.answering;
    final isAsked = answering != null && item.mayAnswer && draft.asks(question);
    final said = draft.answerTo(question, item);
    return ShifaTreatment(
      title: item.plain,
      detail: words.planDetail(item),
      price: words.planPrice(item.price),
      priceNote: words.planBefore(item),
      // An answer that is open again is said by its buttons.
      notes: words.planNotes(
        isAsked ? _open(item) : item,
        chosen: isAsked ? null : _unsaid(item, said),
      ),
      answersLabel: words.patientPlanAnswerFor(treatment: item.plain),
      answers: [
        if (isAsked) ...[
          ShifaAnswerButton(
            label: words.patientPlanYes,
            selected: said == PlanAnswer.yes,
            onPressed: () => answering.say(question, item, PlanAnswer.yes),
          ),
          ShifaAnswerButton(
            label: words.patientPlanNo,
            selected: said == PlanAnswer.no,
            refuses: true,
            onPressed: () => answering.say(question, item, PlanAnswer.no),
          ),
        ],
      ],
      change: answering == null || isAsked || !item.mayAnswer
          ? null
          : _changeOf(context, question, item, answering),
    );
  }
}

/// What was chosen, where it is not what the clinic has already.
PlanAnswer? _unsaid(Treatment item, PlanAnswer? said) => switch (said) {
  PlanAnswer.yes when item.isTaken => null,
  PlanAnswer.no when item.isOut => null,
  _ => said,
};

Treatment _open(Treatment item) =>
    item.isTaken || item.isOut ? item.at(TreatmentState.offered) : item;

ShifaTreatmentChange _changeOf(
  BuildContext context,
  PlanQuestion question,
  Treatment item,
  PlanAnsweringNotifier answering,
) => ShifaTreatmentChange(
  label: context.words.patientPlanChange,
  spoken: context.words.patientPlanChangeFor(treatment: item.plain),
  onPressed: () => answering.reopen(question),
);

/// One place with several solutions: this one, that one, or none of them.
class _Choice extends StatelessWidget {
  const new(this.question, {required this.draft, required this.answering});

  final PlanQuestion question;
  final PlanDraft draft;
  final PlanAnsweringNotifier? answering;

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final answering = this.answering;
    final isAsked = answering != null && draft.asks(question);
    final waits = question.items.any(
      (item) => item.state == TreatmentState.offered,
    );
    // Where one was chosen, that one opens the question again.
    final chosen = question.items.where((item) => item.isTaken).firstOrNull;
    return ShifaDashedFrame(
      children: [
        if (waits || isAsked)
          Say.quiet(
            isAsked ? words.patientPlanChoiceAsk : words.patientPlanChoice,
          ),
        for (final item in question.items)
          ShifaTreatment(
            title: item.plain,
            detail: words.planDetail(item),
            price: words.planPrice(item.price),
            priceNote: words.planBefore(item),
            notes: words.planNotes(
              isAsked && item.mayAnswer && !question.waits ? _open(item) : item,
              chosen:
                  isAsked ||
                      (draft.answerTo(question, item) == PlanAnswer.no &&
                          !draft.isNone(question))
                  ? null
                  : _unsaid(item, draft.answerTo(question, item)),
            ),
            answersLabel: words.patientPlanAnswerFor(treatment: item.plain),
            answers: [
              if (isAsked && item.mayAnswer)
                ShifaAnswerButton(
                  label: words.patientPlanYesChoice,
                  selected: draft.answerTo(question, item) == PlanAnswer.yes,
                  onPressed: () =>
                      answering.say(question, item, PlanAnswer.yes),
                ),
            ],
            change:
                answering == null ||
                    isAsked ||
                    !item.mayAnswer ||
                    (chosen != null && chosen.id != item.id)
                ? null
                : _changeOf(context, question, item, answering),
          ),
        if (isAsked)
          ShifaAnswerButton(
            label: switch (question.askable.length) {
              1 => words.patientPlanNo,
              2 => words.patientPlanNoneOfTwo,
              _ => words.patientPlanNoneOfMany,
            },
            selected: draft.isNone(question),
            refuses: true,
            onPressed: () => answering.none(question),
          ),
      ],
    );
  }
}
