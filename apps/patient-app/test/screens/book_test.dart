// Finding a doctor and booking, as a patient walks through them (spec A-11b,
// criteria 12 to 20, 27, 60).
import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/booking.dart';
import 'package:patient_app/src/app/doctors.dart';
import 'package:patient_app/src/app/phone_lock.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/app/search.dart';
import 'package:patient_app/src/app/session.dart';
import 'package:patient_app/src/data/store/patient_store.dart';
import 'package:shifa_ui/shifa_ui.dart';

import '../support/answers.dart';
import '../support/app.dart';
import '../support/booking_answers.dart';
import '../support/doctor_answers.dart';
import '../support/shots.dart';
import 'book_pictures_test.dart'
    show samerPage, tap, toBooked, toReview, toTypeTapped, toWho, withAnswers;
import 'start_pictures_test.dart' show poll, readPath;

extension on TestApp {
  BookingState get booking => container.read(bookingProvider);

  int count(String method, String path) => api.requests
      .where((request) => request.method == method && request.uri.path == path)
      .length;

  /// Every body sent to [path], as the server reads them.
  List<Object?> all(String path) => [
    for (final request in api.requests)
      if (request.method == 'POST' && request.uri.path == path) request.data,
  ];
}

void main() {
  group('the search', () {
    testWidgets('asks once the typing stops', (tester) async {
      final app = doctorsApp();
      await app.pump(tester, at: Routes.search);
      final before = app.count('POST', searchPath);
      for (final text in ['سا', 'سام', 'سامر']) {
        await type(tester, 'ابحث', text);
        await tester.pump(const Duration(milliseconds: 100));
      }
      expect(app.count('POST', searchPath), before);
      await tester.pump(Search.pause);
      await TestApp.settleScreen(tester);
      expect(app.count('POST', searchPath), before + 1);
      expect(app.api.sent('POST', searchPath)['text'], 'سامر');
    });

    testWidgets('sends the filters, and an area leaves with its city', (
      tester,
    ) async {
      final app = doctorsApp();
      await app.pump(tester, at: Routes.search);
      await tap(['طب عام', 'كل المدن', 'حلب', 'أظهر النتائج'])(tester, app);
      expect(app.api.sent('POST', searchPath), {
        'specialty': 'general',
        'city': aleppo,
      });
      await tap(['كل المناطق', 'الشهباء', 'أظهر النتائج'])(tester, app);
      expect(app.api.sent('POST', searchPath)['area'], isNotNull);
      await tap(['حلب', 'كل المدن', 'أظهر النتائج'])(tester, app);
      expect(app.api.sent('POST', searchPath), {'specialty': 'general'});
    });

    testWidgets('adds the next page below', (tester) async {
      final app = withAnswers({
        searchPath: (200, found([samer], cursor: 'next', total: 2)),
      });
      await app.pump(tester, at: Routes.search);
      final search = app.container.read(searchProvider.notifier);
      await tester.runAsync(() => search.look(const SearchFor()));
      app.api.answers[searchPath] = (200, found([basel], total: 2));
      await tester.runAsync(search.more);
      final shown = app.container.read(searchProvider).found!;
      expect(shown.doctors, hasLength(2));
      expect(shown.cursor, isNull);
      expect(app.api.sent('POST', searchPath)['cursor'], 'next');
    });
  });

  group('the favourites', () {
    testWidgets('can be taken back at once', (tester) async {
      final app = withAnswers({
        favouritesPath: (200, favourites([samer])),
        'DELETE $favouritesPath/$najjarAddress/samer': (
          200,
          favourites(const []),
        ),
        'PUT $favouritesPath/$najjarAddress/samer': (200, favourites([samer])),
      });
      await app.pump(tester, at: samerPage);
      await tester.tap(find.bySemanticsLabel('أزل من المفضلة'));
      await TestApp.settleScreen(tester);
      expect(app.container.read(favouritesProvider).value!.items, isEmpty);
      await press(tester, 'تراجع');
      expect(app.container.read(favouritesProvider).value!.items, hasLength(1));
    });

    testWidgets('say when they are full', (tester) async {
      final app = withAnswers({
        favouritesPath: (200, favourites(const [])),
        'PUT $favouritesPath/$najjarAddress/samer': (
          409,
          refusal('favourite_limit'),
        ),
      });
      await app.pump(tester, at: samerPage);
      await tester.tap(find.bySemanticsLabel('أضف إلى المفضلة'));
      await TestApp.settleScreen(tester);
      expect(find.textContaining('امتلأت المفضلة'), findsOneWidget);
    });
  });

  group('booking', () {
    testWidgets('holds first, then books for a child in her own name', (
      tester,
    ) async {
      final app = doctorsApp();
      await app.pump(tester, at: samerPage);
      await tap(toTypeTapped)(tester, app);
      expect(app.api.sent('POST', holdsPath), {
        'address': najjarAddress,
        'doctorSlug': 'samer',
        'branch': 'shahba',
        'typeId': firstVisit,
        'startsAt': '2026-12-24T07:15:00.000Z',
      });
      await tap(toBooked.skip(toTypeTapped.length).toList())(tester, app);
      final sent = app.api.sent('POST', bookPath);
      expect(sent['holdId'], holdId);
      expect(sent['personId'], salma);
      expect(sent['booker'], 'ريم أحمد العلي');
      expect(sent['privacyVersion'], 1);
      expect(sent.containsKey('shareHealth'), isFalse);
      expect(app.count('POST', holdsPath), 1, reason: 'held once');

      await press(tester, 'أضف إلى تقويم الهاتف');
      final event = app.phone.events.single;
      expect(event.start, DateTime.utc(2026, 12, 24, 7, 15));
      expect(event.title, isNot(contains('سلمى')));
    });

    testWidgets('is booked once however often it is sent', (tester) async {
      final app = withAnswers({bookPath: (500, refusal('internal'))});
      await app.pump(tester, at: samerPage);
      await tap(toBooked)(tester, app);
      expect(find.text('لم يُثبَّت الموعد'), findsOneWidget);
      app.api.answers[bookPath] = (201, appointment());
      await press(tester, 'أعد المحاولة');
      expect(app.booking.step, BookStep.done);
      final ids = [for (final body in app.all(bookPath)) (body! as Json)['id']];
      expect(ids, hasLength(2));
      expect(ids.toSet(), hasLength(1));
    });

    testWidgets('asks before the clinic sees the health answers', (
      tester,
    ) async {
      final app = withAnswers({reviewPath: (200, review(share: true))});
      await app.pump(tester, at: samerPage);
      await tap(toBooked)(tester, app);
      expect(app.count('POST', bookPath), 0);
      await press(tester, 'ثبّت دون مشاركة');
      expect(app.api.sent('POST', bookPath)['shareHealth'], false);
    });

    testWidgets('the answers stand behind the lock of the file', (
      tester,
    ) async {
      final app = withAnswers({reviewPath: (200, review(share: true))});
      await app.pump(tester, at: samerPage);
      await tester.runAsync(
        () =>
            app.container.read(fileLockSettingProvider.notifier).turn(on: true),
      );
      await tap(toBooked)(tester, app);
      expect(find.textContaining('مقفل'), findsOneWidget);
      app.lock.opens = false;
      await press(tester, 'أظهره');
      expect(find.textContaining('مقفل'), findsOneWidget);
      app.lock.opens = true;
      await press(tester, 'أظهره');
      expect(find.textContaining('مقفل'), findsNothing);
    });

    testWidgets('a taken time leads back to the times, with the nearest', (
      tester,
    ) async {
      final app = withAnswers({
        bookPath: (
          409,
          refusal('slot_taken', {
            'nearest': [slotAt('2026-12-24T07:45:00.000Z')],
          }),
        ),
      });
      await app.pump(tester, at: samerPage);
      await tap(toBooked)(tester, app);
      expect(app.booking.step, BookStep.time);
      expect(find.textContaining('10:45'), findsWidgets);
      app.api.answers[bookPath] = (201, appointment());
      await tap(['24', '10:45', 'متابعة'])(tester, app);
      expect(app.count('POST', holdsPath), 2);
      expect(app.booking.personId, salma, reason: 'nothing is asked twice');
    });

    testWidgets('held again after the minutes are over, it goes on', (
      tester,
    ) async {
      final app = withAnswers({
        '$holdsPath/$holdId': (
          200,
          hold(state: 'ended', nearest: [slotAt('2026-12-24T07:15:00.000Z')]),
        ),
      });
      await app.pump(tester, at: samerPage);
      await tap(toReview)(tester, app);
      app.disk.clock.advanceBy(const Duration(minutes: 5));
      app.api.answers[holdsPath] = (201, hold(minutes: 10));
      await tester.pump(const Duration(seconds: 1));
      await TestApp.settleScreen(tester);
      expect(find.text('انتهى حجز الوقت'), findsOneWidget);
      await press(tester, 'احجز الوقت مجددًا');
      expect(app.count('POST', holdsPath), 2);
      expect(app.booking.step, BookStep.review);
    });

    testWidgets('gives more minutes when asked', (tester) async {
      final app = withAnswers({
        holdsPath: (201, hold(minutes: 1, less: 15)),
        '$holdsPath/$holdId/extend': (200, hold(extendable: false)),
      });
      await app.pump(tester, at: samerPage);
      await tap([...toReview, 'أحتاج وقتًا أكثر'])(tester, app);
      expect(app.booking.endsAt, DateTime.parse('2026-12-23T08:04:31Z'));
      expect(find.text('أحتاج وقتًا أكثر'), findsNothing);
    });

    testWidgets('leaving gives the time back', (tester) async {
      final app = withAnswers({'DELETE $holdsPath/$holdId': (204, null)});
      await app.pump(tester, at: samerPage);
      await tap(toWho)(tester, app);
      await tester.tap(find.bySemanticsLabel('رجوع'));
      await TestApp.settleScreen(tester);
      expect(app.booking.step, BookStep.type);
      expect(app.count('DELETE', '$holdsPath/$holdId'), 0);
      await tester.tap(find.bySemanticsLabel('رجوع'));
      await TestApp.settleScreen(tester);
      expect(app.count('DELETE', '$holdsPath/$holdId'), 1);
      expect(find.byType(ShifaTabBar), findsNothing);
      expect(app.booking.step, BookStep.none);
    });

    testWidgets('a privacy text that changed is agreed to first', (
      tester,
    ) async {
      final app = withAnswers({bookPath: (409, refusal('privacy_changed'))});
      await app.pump(tester, at: samerPage);
      app.api.answers[sessionPath] = (200, accountSession(current: 2));
      app.api.answers[privacyPath] = (200, privacyText(version: 2));
      await tap(toBooked)(tester, app);
      expect(find.text('تغيّر نص الخصوصية'), findsOneWidget);
      app.api.answers['/patient/consent'] = (
        200,
        accountSession(agreed: 2, current: 2),
      );
      app.api.answers[bookPath] = (201, appointment());
      await press(tester, 'أوافق وأتابع');
      expect(app.booking.step, BookStep.done);
      expect(app.api.sent('POST', bookPath)['privacyVersion'], 2);
    });
  });

  group('a guest', () {
    TestApp guest() {
      final app = doctorsApp(signedIn: false);
      app.api.answers.addAll({
        signInPath: (201, phoneProof()),
        readPath: (200, signInRead()),
      });
      return app;
    }

    Future<void> signIn(WidgetTester tester, TestApp app) async {
      app.api.answers[readPath] = (
        200,
        signInRead(state: 'verified', next: 'open', token: testToken),
      );
      await poll(tester);
    }

    Future<void> toSignIn(WidgetTester tester, TestApp app) async {
      await tap([...toWho, 'ادخل برقم هاتفك'])(tester, app);
      await press(tester, 'أوافق وأتابع');
      await type(tester, 'رقم الهاتف', '0930000123');
      await press(tester, 'أعطني الرمز');
    }

    testWidgets('signs in on the way and books what was held', (tester) async {
      final app = guest();
      await app.pump(tester, at: samerPage);
      await toSignIn(tester, app);
      expect(app.api.sent('POST', signInPath)['holdId'], holdId);
      await signIn(tester, app);
      expect(app.container.read(sessionProvider), SessionState.open);
      expect(app.booking.step, BookStep.who);
      await tap(['سلمى', 'متابعة', 'ثبّت الموعد'])(tester, app);
      expect(app.booking.step, BookStep.done);
    });

    testWidgets('finds the booking again after Android stopped the app', (
      tester,
    ) async {
      final app = guest();
      await app.pump(tester, at: samerPage);
      await toSignIn(tester, app);
      final kept = await tester.runAsync(
        () => app.container.read(storeProvider).meta('booking'),
      );
      expect(kept, contains(holdId));
      expect(kept, isNot(contains('0930000123')));

      final later = doctorsApp(disk: app.disk..restart());
      await later.pump(tester, at: Routes.book);
      expect(later.booking.step, BookStep.who);
      expect(find.textContaining('10:15'), findsWidgets);
    });
  });

  testWidgets('the way there and the phone open outside the app', (
    tester,
  ) async {
    final app = doctorsApp();
    await app.pump(tester, at: samerPage);
    await press(tester, 'الاتجاهات');
    await press(tester, 'اتصل');
    expect(app.phone.opened.first, contains('36.21'));
    expect(app.phone.opened.last, 'tel:+963212123456');
  });
}
