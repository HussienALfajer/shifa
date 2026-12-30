// The plan's page in a test: opened, answered by the server, and what the app
// sent.
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/app/cached.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/data/store/patient_store.dart';

import 'app.dart';
import 'file_answers.dart';
import 'plan_answers.dart';

/// A phone long enough for the whole plan.
const planScreen = Size(390, 3000);

/// The plan opened, on a screen that shows all of it.
Future<TestApp> openPlan(WidgetTester tester, [TestApp? app]) async {
  final it = app ?? planApp();
  await it.pump(tester, at: Routes.paper(planId), size: planScreen);
  return it;
}

/// The last answer sent, by treatment.
Map<String, Object?> answersSent(TestApp app) => {
  for (final item
      in (app.api.sent('POST', answerPath)['items']! as List).cast<Json>())
    item['id']! as String: item['answer'],
};

/// How often an answer was sent.
int sentTimes(TestApp app) =>
    app.api.requests.where((r) => r.uri.path == answerPath).length;

/// Reads the list again, as at the app's return.
Future<void> comeBack(WidgetTester tester, TestApp app) async {
  app.container.read(resumedProvider.notifier).returned();
  await TestApp.settleScreen(tester);
}

/// The server has [copy] now, and lists it by [row].
void serve(TestApp app, Json copy, [Json? row]) {
  final own = row ?? planRow();
  app.api.answers[papersPath] = (200, paperList([own, rxRow]));
  app.api.answers[planPath] = (200, planDetail(own, copy));
}
