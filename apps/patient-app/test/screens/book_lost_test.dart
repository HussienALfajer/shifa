// A booking whose answer was lost on the way (spec A-11a criterion 21, A-11b
// criterion 14): the app asks what became of it before anything new begins,
// and never says «not booked» while it does not know.
import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/app/booking.dart';
import 'package:patient_app/src/data/store/patient_store.dart';

import '../support/answers.dart';
import '../support/app.dart';
import '../support/booking_answers.dart';
import '../support/doctor_answers.dart';
import '../support/shots.dart';
import '../support/visit_answers.dart' show refused;
import '../support/visit_steps.dart' show asked;
import 'book_pictures_test.dart' show samerPage, tap, toBooked;

const _post = 'POST $bookPath';
const _notBooked = 'لم يُثبَّت الموعد';
const _unknown = 'لم يصل الرد';
const _again = 'أعد المحاولة';

extension on TestApp {
  BookingState get booking => container.read(bookingProvider);
  Booking get steps => container.read(bookingProvider.notifier);

  /// The ids of the bookings sent, in order.
  List<String> get sentIds => [
    for (final request in api.requests)
      if (request.method == 'POST' && request.uri.path == bookPath)
        (request.data! as Json)['id']! as String,
  ];

  String get sentPath => '/patient/appointments/${sentIds.last}';

  int get holds => asked(this, 'POST', holdsPath);

  /// The clinic has what was sent last, in [state].
  void stands({String state = 'confirmed'}) => api.answers[sentPath] = (
    200,
    {'nearest': const <Json>[], ...appointment(id: sentIds.last, state: state)},
  );
}

/// Sends a booking whose answer does not come.
Future<TestApp> _lost(WidgetTester tester) async {
  final app = doctorsApp()..api.lost.add(_post);
  await app.pump(tester, at: samerPage);
  await tap(toBooked)(tester, app);
  return app;
}

/// The five minutes of the hold pass.
Future<void> _holdEnds(WidgetTester tester, TestApp app) async {
  app.api.answers['$holdsPath/$holdId'] = (
    200,
    hold(state: 'ended', nearest: [slotAt('2026-12-24T07:15:00.000Z')]),
  );
  app.disk.clock.advanceBy(const Duration(minutes: 6));
  await tester.pump(const Duration(seconds: 1));
  await TestApp.settleScreen(tester);
}

void main() {
  testWidgets('is not said to have failed', (tester) async {
    final app = await _lost(tester);
    expect(app.booking.step, BookStep.review);
    expect(find.text(_notBooked), findsNothing);
    expect(find.text(_unknown), findsOneWidget);
    expect(find.text(_again), findsOneWidget);
  });

  testWidgets('is still not known when the next try never left', (
    tester,
  ) async {
    final app = await _lost(tester);
    app.api.offline = true;
    await press(tester, _again);
    expect(find.text(_unknown), findsOneWidget);
    expect(find.textContaining(_notBooked), findsNothing);
  });

  testWidgets('is found once its hold is over', (tester) async {
    final app = await _lost(tester);
    app.stands();
    await _holdEnds(tester, app);
    expect(app.booking.step, BookStep.done);
    expect(app.booking.booked!.id, app.sentIds.single);
    expect(app.holds, 1);
  });

  testWidgets('that did not arrive leads to the time again', (tester) async {
    final app = await _lost(tester);
    await _holdEnds(tester, app);
    expect(asked(app, 'GET', app.sentPath), 1);
    expect(find.text('انتهى حجز الوقت'), findsOneWidget);
    app.api.lost.clear();
    app.api.answers[holdsPath] = (201, hold(minutes: 11));
    await press(tester, 'احجز الوقت مجددًا');
    await press(tester, 'ثبّت الموعد');
    expect(app.booking.step, BookStep.done);
    // Should the first still arrive, it meets the second: booked once.
    expect(app.sentIds.toSet(), hasLength(1));
  });

  testWidgets('stays unknown while nobody answers, then is asked for again', (
    tester,
  ) async {
    final app = await _lost(tester);
    app.api.lost.add('GET ${app.sentPath}');
    await _holdEnds(tester, app);
    expect(app.booking.step, BookStep.review);
    expect(find.text(_unknown), findsOneWidget);
    expect(find.text('انتهى حجز الوقت'), findsNothing);
    app.api.lost.clear();
    app.stands();
    await press(tester, _again);
    expect(app.booking.step, BookStep.done);
    expect(app.sentIds, hasLength(1), reason: 'asked for, not sent again');
  });

  testWidgets('goes on to the time when a late look finds nothing', (
    tester,
  ) async {
    final app = await _lost(tester);
    app.api.lost.add('GET ${app.sentPath}');
    await _holdEnds(tester, app);
    app.api.lost.clear();
    await press(tester, _again);
    expect(find.text('انتهى حجز الوقت'), findsOneWidget);
    expect(find.text('احجز الوقت مجددًا'), findsOneWidget);
  });

  testWidgets('is tried again as it was sent, not for another chosen since', (
    tester,
  ) async {
    final app = await _lost(tester);
    app.steps.back();
    await TestApp.settleScreen(tester);
    await press(tester, 'ريم');
    expect(app.booking.personId, reem);
    app.api.lost.add('GET ${app.sentPath}');
    await _holdEnds(tester, app);
    expect(find.text(_unknown), findsOneWidget);
    app.api.lost.clear();
    app.api.answers[holdsPath] = (201, hold(minutes: 11));
    await press(tester, _again);
    await press(tester, 'احجز الوقت مجددًا');
    expect(find.text('سلمى خالد العمر'), findsOneWidget);
    await press(tester, 'ثبّت الموعد');
    expect(app.api.sent('POST', bookPath)['personId'], salma);
  });

  testWidgets('is asked for before another time is held', (tester) async {
    final app = await _lost(tester);
    app.stands();
    app.steps.otherTime();
    await TestApp.settleScreen(tester);
    await tap(['24', '10:45', 'متابعة'])(tester, app);
    expect(app.booking.step, BookStep.done);
    expect(app.booking.booked!.id, app.sentIds.single);
    expect(app.holds, 1);
  });

  testWidgets('is asked for when the same doctor is booked anew', (
    tester,
  ) async {
    final app = await _lost(tester);
    app.stands();
    await tester.runAsync(app.steps.leave);
    goTo(tester, samerPage);
    await TestApp.settleScreen(tester);
    await tap(['24', '10:15'])(tester, app);
    expect(app.booking.step, BookStep.done);
    expect(app.booking.booked!.id, app.sentIds.single);
    expect(app.holds, 1);
  });

  for (final state in ['cancelled', 'declined', 'unanswered', 'past']) {
    testWidgets('that is $state by now does not end the next booking', (
      tester,
    ) async {
      final app = await _lost(tester);
      final first = app.sentIds.single;
      app.stands(state: state);
      await tester.runAsync(app.steps.leave);
      goTo(tester, samerPage);
      await TestApp.settleScreen(tester);
      await tap(['24', '10:15'])(tester, app);
      expect(app.booking.step, BookStep.type);
      expect(app.booking.booked, isNull);
      expect(app.holds, 2);
      app.api.lost.clear();
      await tap(['متابعة', 'سلمى', 'متابعة', 'ثبّت الموعد'])(tester, app);
      expect(app.booking.step, BookStep.done);
      expect(app.sentIds.last, isNot(first), reason: 'its id is used');
    });
  }

  testWidgets('that waits for the clinic is found all the same', (
    tester,
  ) async {
    final app = await _lost(tester);
    app.stands(state: 'waiting_approval');
    await _holdEnds(tester, app);
    expect(app.booking.step, BookStep.done);
    expect(find.text('ثبّت الموعد'), findsNothing);
  });

  testWidgets('that the clinic declined is not said to be booked by a retry', (
    tester,
  ) async {
    final app = await _lost(tester);
    app.api.lost.clear();
    app.api.answers[bookPath] = (201, appointment(state: 'declined'));
    app.api.answers['$holdsPath/$holdId'] = (200, hold(state: 'ended'));
    await press(tester, _again);
    expect(app.booking.step, BookStep.review);
    expect(app.booking.booked, isNull);
    expect(find.text('انتهى حجز الوقت'), findsOneWidget);
  });

  testWidgets('is asked for when the next try is refused', (tester) async {
    final app = await _lost(tester);
    app.api.lost.clear();
    app.api.answers[bookPath] = refused('hold_ended');
    app.stands();
    await press(tester, _again);
    expect(app.booking.step, BookStep.done);
  });

  testWidgets('that has the id already is found, not refused for ever', (
    tester,
  ) async {
    final app = await _lost(tester);
    app.api.lost.clear();
    app.api.answers[bookPath] = refused('appointment_id_taken');
    app.stands();
    await press(tester, _again);
    expect(app.booking.step, BookStep.done);
  });

  testWidgets('an id that is somebody else’s is given up', (tester) async {
    final app = doctorsApp()
      ..api.answers[bookPath] = refused('appointment_id_taken');
    await app.pump(tester, at: samerPage);
    await tap(toBooked)(tester, app);
    expect(find.text(_notBooked), findsOneWidget);
    app.api.answers[bookPath] = (201, appointment());
    await press(tester, _again);
    expect(app.booking.step, BookStep.done);
    expect(app.sentIds.toSet(), hasLength(2));
  });

  testWidgets('a server that failed is asked before «not booked» is said', (
    tester,
  ) async {
    final app = doctorsApp()
      ..api.answers[bookPath] = (500, refusal('internal'));
    await app.pump(tester, at: samerPage);
    await tap(toBooked)(tester, app);
    expect(asked(app, 'GET', app.sentPath), 1);
    expect(find.text(_notBooked), findsOneWidget);
    // It may have been busy with it all the same.
    app.stands();
    await _holdEnds(tester, app);
    expect(app.booking.step, BookStep.done);
  });
}
