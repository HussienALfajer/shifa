// What the tests of appointments do more than once.
import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/data/store/patient_store.dart';

import 'app.dart';
import 'shots.dart';
import 'visit_answers.dart';

const salmaPath = '$appointmentsPath/$salmaNext';
const turnPath = '$appointmentsPath/$reemToday/turn';

int asked(TestApp app, String method, String path) => app.api.requests
    .where((r) => r.method == method && r.uri.path == path)
    .length;

Future<void> line(WidgetTester tester, TestApp app, {required bool on}) async {
  app.api.offline = !on;
  app.network.joined(on);
  await TestApp.settleScreen(tester);
}

/// Lets [time] pass on the screen's own clock.
Future<void> pass(WidgetTester tester, Duration time) async {
  await tester.pump(time);
  await TestApp.settleScreen(tester);
}

void answerTurn(TestApp app, Json turn) =>
    app.api.answers[turnPath] = (200, turn);

Future<void> cancelSalma(WidgetTester tester) async {
  await press(tester, 'ألغِ الموعد');
  await press(tester, 'ألغِ الموعد');
}
