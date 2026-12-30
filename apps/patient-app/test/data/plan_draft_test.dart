// What the patient says to a plan before it is sent (spec B-02a, criteria 17
// to 19): one question for a place, sums in each currency, and answers that
// stand only on what did not change.
import 'dart:convert';
import 'dart:io';

import 'package:api_client_dart/api_client_dart.dart' as api;
import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/data/papers/plan.dart';
import 'package:patient_app/src/data/papers/plan_draft.dart';
import 'package:patient_app/src/data/store/patient_store.dart';

import '../support/plan_answers.dart';

TreatmentPlan read(Json copy) => TreatmentPlan.of(api.PlanCopy.fromJson(copy));

final TreatmentPlan offered = read(planCopy());

PlanQuestion questionOf(TreatmentPlan plan, String id) =>
    PlanQuestion.of(plan)
        .firstWhere((question) => question.items.any((item) => item.id == id));

/// Says [answer] to the treatment [id] of [plan].
PlanDraft say(
  PlanDraft draft,
  String id,
  PlanAnswer answer, [
  TreatmentPlan? plan,
]) {
  final on = plan ?? offered;
  return draft.say(
    questionOf(on, id),
    on.items.firstWhere((item) => item.id == id),
    answer,
  );
}

Map<String, int> sums(Iterable<Treatment> items) => {
  for (final sum in sumsOf(items)) sum.currency: sum.minor,
};

void main() {
  const yes = PlanAnswer.yes;
  const no = PlanAnswer.no;
  const open = PlanAnswer.open;
  const draft = PlanDraft();

  test('the solutions for one place are one question', () {
    expect(PlanQuestion.of(offered), hasLength(5));
    expect(draft.countOn(offered), (told: 0, all: 5));
    final chosen = say(draft, implant, yes);
    expect(chosen.countOn(offered), (told: 1, all: 5));
    expect(chosen.answersOn(offered), {
      root: open,
      fill: open,
      clean: open,
      crown: open,
      implant: yes,
      bridge: no,
    });
    final other = say(chosen, bridge, yes);
    expect(other.answersOn(offered), containsPair(implant, no));
    expect(other.answersOn(offered), containsPair(bridge, yes));
  });

  test('the same press takes an answer back', () {
    expect(say(say(draft, root, yes), root, yes).isEmpty, isTrue);
    expect(say(say(draft, implant, yes), implant, yes).isEmpty, isTrue);
    final question = questionOf(offered, implant);
    final none = draft.none(question);
    expect(none.isNone(question), isTrue);
    expect(none.answersOn(offered), containsPair(implant, no));
    expect(none.answersOn(offered), containsPair(bridge, no));
    expect(none.none(question).isEmpty, isTrue);
  });

  test('counts the suggested solution until one is chosen', () {
    expect(sums(countedOf(offered.items)), {'USD': 61800, 'TRY': 160000});
    final chosen = say(draft, bridge, yes);
    final after = countedOf(chosen.after(offered));
    expect(sums(after.where((item) => item.isTaken)), {'USD': 36000});
    expect(sums(after.where((item) => !item.isTaken)), {
      'USD': 16800,
      'TRY': 160000,
    });
  });

  test('counts as the server does', () {
    final fixtures = jsonDecode(
      File('../../packages/contracts/fixtures/responses.json')
          .readAsStringSync(),
    ) as Json;
    final copies = [
      for (final row in (fixtures['valid']! as List).cast<Json>())
        if (row['body'] case {'plan': {'offerNumber': _} && final Json copy})
          copy,
    ];
    expect(copies.length, greaterThan(1));
    for (final copy in copies) {
      final counted = countedOf(read(copy).items);
      for (final total in (copy['totals']! as List).cast<Json>()) {
        final currency = total['currency']! as String;
        int said(String what) =>
            int.parse((total[what]! as Json)['minor']! as String);
        int here(Iterable<Treatment> items) => sums(items)[currency] ?? 0;
        expect(here(counted), said('net'));
        expect(here(counted.where((item) => item.isTaken)), said('accepted'));
        expect(here(counted.where((item) => !item.isTaken)), said('waiting'));
      }
    }
  });

  test('what is declined or taken off costs nothing', () {
    final plan = read(
      planCopy(
        items: changed({
          root: {'state': 'cancelled', 'mayAnswer': false},
          implant: {'state': 'declined'},
          bridge: {'state': 'declined'},
        }),
      ),
    );
    expect(sums(countedOf(plan.items)), {'USD': 10800, 'TRY': 160000});
  });

  test('opened again it is as it was sent, and can be left so', () {
    final plan = read(
      planCopy(
        items: changed({
          crown: {'state': 'accepted', 'appointment': booking()},
          implant: {'state': 'accepted'},
          bridge: {'state': 'declined'},
        }),
      ),
    );
    final again = draft
        .reopen(questionOf(plan, crown))
        .reopen(questionOf(plan, implant));
    expect(again.changes(plan), isTrue);
    expect(again.answersOn(plan), {
      root: open,
      fill: open,
      clean: open,
      crown: yes,
      implant: yes,
      bridge: no,
    });
    expect(again.stillBooked(plan), isEmpty);
    final back = say(again, crown, no, plan);
    expect(back.stillBooked(plan).single.id, booking()['id']);
    final left = say(back, root, yes, plan).leave(plan);
    expect(left.changes(plan), isFalse);
    expect(left.answersOn(plan), {root: yes, fill: open, clean: open});
  });

  test('taken back without another answer it is undecided again', () {
    final plan = read(planCopy(items: all('accepted', mayAnswer: true)));
    final question = questionOf(plan, crown);
    final cleared = say(draft.reopen(question), crown, yes, plan);
    expect(cleared.asks(question), isTrue);
    expect(cleared.answersOn(plan), {crown: open});
    expect(cleared.countOn(plan), (told: 0, all: 1));
  });

  test('stands only on what did not change', () {
    final said = say(say(say(draft, root, yes), crown, yes), implant, yes);
    final cheaper = read(
      planCopy(
        items: changed({
          crown: {'net': money(95)},
        }),
      ),
    );
    expect(said.on(cheaper).answersOn(cheaper), {
      root: yes,
      fill: open,
      clean: open,
      crown: open,
      implant: yes,
      bridge: no,
    });
    // A solution beside the chosen one costs something else: asked anew.
    final beside = read(
      planCopy(
        items: changed({
          bridge: {'net': money(200)},
        }),
      ),
    );
    expect(said.on(beside).answersOn(beside), containsPair(implant, open));
    final made = read(
      planCopy(
        items: changed({
          root: {'state': 'done', 'mayAnswer': false},
        }),
      ),
    );
    expect(said.on(made).answersOn(made), isNot(contains(root)));
    final stopped = read(planCopy(items: all('cancelled'), state: 'stopped'));
    expect(said.isLostOn(stopped), isTrue);
  });

  test('asked about one more solution, what was accepted is not lost', () {
    final plan = read(
      planCopy(
        items: changed({
          implant: {'state': 'accepted'},
        }),
      ),
    );
    expect(draft.answersOn(plan), isNot(contains(implant)));
    expect(draft.answersOn(plan), containsPair(bridge, open));
    expect(say(draft, bridge, yes, plan).answersOn(plan), {
      root: open,
      fill: open,
      clean: open,
      crown: open,
      implant: no,
      bridge: yes,
    });
  });
}
