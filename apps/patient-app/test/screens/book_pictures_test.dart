// Every state of the boards `A11bSearch`, `A11bDoctor` and `A11bBook` (spec
// A-11b, criteria 12 to 20, 27, 33, 60).
@Tags(['pictures'])
library;

import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/data/store/patient_store.dart';
import 'package:shifa_ui/shifa_ui.dart';

import '../support/answers.dart';
import '../support/app.dart';
import '../support/booking_answers.dart';
import '../support/doctor_answers.dart';
import '../support/shots.dart';

typedef Act = Future<void> Function(WidgetTester tester, TestApp app);

final String samerPage = Routes.doctor(najjarAddress, 'samer');

TestApp withAnswers(Map<String, (int, Object?)> answers, {bool guest = false}) {
  final app = doctorsApp(signedIn: !guest);
  app.api.answers.addAll(answers);
  return app;
}

Act tap(List<String> labels) => (tester, _) async {
  for (final label in labels) {
    await press(tester, label);
  }
};

/// From the doctor's page to the review: a time, the kind, and Salma.
const toTypeTapped = ['24', '10:15'];
const List<String> toWho = [...toTypeTapped, 'متابعة'];
const List<String> toReview = [...toWho, 'سلمى', 'متابعة'];
const List<String> toBooked = [...toReview, 'ثبّت الموعد'];

final Json queuePage = doctorPage(
  days: [queueDay],
  next: {
    'kind': 'queue',
    'date': '2026-12-23',
    'shiftId': '09:00',
    'nextNumber': 31,
    'expectedAt': '2026-12-23T08:50:00.000Z',
    'openUntil': '2026-12-23T10:00:00.000Z',
  },
);

TestApp byNumber() => withAnswers({
  samerAt: (200, queuePage),
  '$samerAt/free-time': (200, freeTime(days: [queueDay], until: '2026-12-23')),
  holdsPath: (201, hold(number: 31)),
  '$holdsPath/$holdId': (200, hold(number: 31)),
  reviewPath: (200, review(person: reem, number: true)),
  bookPath: (
    201,
    appointment(person: reem, number: true, allowed: ['cancel', 'follow']),
  ),
});
const toNumber = ['احجز', 'متابعة'];
const List<String> toNumberReview = [
  ...toNumber,
  'احجز هذا الرقم',
  'ريم',
  'متابعة',
];

void main() => takeShots([
  // Search.
  const Shot('search-start', Routes.search, doctorsApp),
  Shot(
    'search-typing',
    Routes.search,
    () {
      return withAnswers({
        searchPath: (200, found([samer], clinics: [najjarFound])),
      });
    },
    (tester, _) async {
      await type(tester, 'ابحث', 'سامر حدا');
      await tester.pump(const Duration(milliseconds: 500));
      await TestApp.settleScreen(tester);
    },
  ),
  Shot('search-results', Routes.search, doctorsApp, tap(['طب عام'])),
  Shot(
    'search-none',
    Routes.search,
    () => withAnswers({searchPath: (200, found(const []))}),
    tap(['طب عام', 'كل المدن', 'حلب', 'أظهر النتائج']),
  ),
  Shot('search-guest', Routes.search, () => doctorsApp(signedIn: false)),
  Shot('search-city', Routes.search, doctorsApp, tap(['طب عام', 'كل المدن'])),
  Shot(
    'search-area',
    Routes.search,
    doctorsApp,
    tap(['طب عام', 'كل المدن', 'حلب', 'أظهر النتائج', 'كل المناطق']),
  ),
  Shot('search-specialty', Routes.search, doctorsApp, (tester, _) async {
    await press(tester, 'طب عام');
    // Now the filter; the doctors below say the same.
    await tester.tap(find.widgetWithText(ShifaButton, 'طب عام'));
    await TestApp.settleScreen(tester);
  }),
  Shot(
    'search-favourites',
    Routes.favourites,
    () => withAnswers({
      favouritesPath: (200, favourites([samer], gone: true)),
    }),
  ),
  Shot('search-offline', Routes.search, () => doctorsApp()..api.offline = true),
  // Doctor.
  Shot('doctor-page', samerPage, doctorsApp, tap(['24'])),
  Shot(
    'doctor-faved',
    samerPage,
    () {
      return withAnswers({
        favouritesPath: (200, favourites(const [])),
        'PUT $favouritesPath/$najjarAddress/samer': (200, favourites([samer])),
      });
    },
    (tester, _) async {
      await tester.tap(find.bySemanticsLabel('أضف إلى المفضلة'));
      await TestApp.settleScreen(tester);
    },
  ),
  Shot(
    'doctor-branches',
    samerPage,
    () => withAnswers({
      samerAt: (200, doctorPage(choice: true)),
      '$samerAt?branch=shahba': (200, doctorPage()),
    }),
  ),
  Shot(
    'doctor-full',
    samerPage,
    () => withAnswers({
      samerAt: (200, doctorPage(days: const [], next: nothingFree)),
    }),
  ),
  Shot(
    'doctor-phone-only',
    samerPage,
    () =>
        withAnswers({samerAt: (200, doctorPage(doctor: dima, days: const []))}),
  ),
  Shot('doctor-number', samerPage, byNumber),
  Shot(
    'doctor-error',
    samerPage,
    () => withAnswers({samerAt: (500, refusal('internal'))}),
  ),
  Shot(
    'doctor-gone',
    samerPage,
    () => withAnswers({samerAt: (404, refusal('not_found'))}),
  ),
  Shot(
    'clinic',
    Routes.clinic(najjarAddress),
    () => withAnswers({'/public/clinics/$najjarAddress': (200, clinicPage)}),
  ),
  // Booking.
  Shot('book-type', samerPage, doctorsApp, tap(['احجز'])),
  Shot('book-type-tapped', samerPage, () {
    return withAnswers({
      '$samerAt/free-time?branch=shahba&typeId=$heartTrace'
          '&from=2026-12-24&days=1': (
        200,
        freeTime(days: [freeDay('2026-12-24')]),
      ),
    });
  }, tap(toTypeTapped)),
  Shot(
    'book-time',
    samerPage,
    doctorsApp,
    tap(['احجز', 'متابعة', '24', '10:15']),
  ),
  Shot('book-number', samerPage, byNumber, tap(toNumber)),
  Shot('book-who', samerPage, doctorsApp, tap([...toWho, 'سلمى'])),
  Shot('book-review', samerPage, doctorsApp, tap(toReview)),
  Shot('book-review-number', samerPage, byNumber, tap(toNumberReview)),
  Shot(
    'book-review-approval',
    samerPage,
    () => withAnswers({reviewPath: (200, review(approval: true))}),
    tap(toReview),
  ),
  Shot('book-soon', samerPage, () {
    return withAnswers({holdsPath: (201, hold(minutes: 1, less: 15))});
  }, tap(toReview)),
  Shot(
    'book-share',
    samerPage,
    () => withAnswers({reviewPath: (200, review(share: true))}),
    tap(toBooked),
  ),
  Shot('book-sending', samerPage, doctorsApp, (tester, app) async {
    await tap(toReview)(tester, app);
    app.api.hold = Completer();
    await tester.tap(find.text('ثبّت الموعد'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));
    addTearDown(() => app.api.hold?.complete());
  }),
  Shot('book-done', samerPage, doctorsApp, tap(toBooked)),
  Shot(
    'book-done-number',
    samerPage,
    byNumber,
    tap([...toNumberReview, 'ثبّت الرقم']),
  ),
  Shot(
    'book-pending',
    samerPage,
    () =>
        withAnswers({bookPath: (201, appointment(state: 'waiting_approval'))}),
    tap(toBooked),
  ),
  Shot(
    'book-failed',
    samerPage,
    () => withAnswers({bookPath: (500, refusal('internal'))}),
    tap(toBooked),
  ),
  Shot(
    'book-unknown',
    samerPage,
    () => doctorsApp()..api.lost.add('POST $bookPath'),
    tap(toBooked),
  ),
  Shot(
    'book-taken',
    samerPage,
    () => withAnswers({
      bookPath: (
        409,
        refusal('slot_taken', {
          'nearest': [slotAt('2026-12-24T07:45:00.000Z')],
        }),
      ),
    }),
    tap(toBooked),
  ),
  Shot(
    'book-over',
    samerPage,
    () => withAnswers({
      holdsPath: (201, hold(minutes: 0, less: -3)),
      '$holdsPath/$holdId': (
        200,
        hold(state: 'ended', nearest: [slotAt('2026-12-24T07:15:00.000Z')]),
      ),
    }),
    (tester, app) async {
      await tap(toReview)(tester, app);
      app.disk.clock.advanceBy(const Duration(seconds: 4));
      await tester.pump(const Duration(seconds: 1));
      await TestApp.settleScreen(tester);
    },
  ),
  Shot(
    'book-same-day',
    samerPage,
    () => withAnswers({
      reviewPath: (
        409,
        refusal('limit_reached', {
          'bookingLimit': {
            'kind': 'same_day',
            'own': {
              'appointmentId': bookedId,
              'startsAt': '2026-12-24T07:15:00.000Z',
              'number': null,
              'doctorName': 'د. سامر حداد',
            },
          },
        }),
      ),
    }),
    tap(toReview),
  ),
  Shot(
    'book-limit',
    samerPage,
    () => withAnswers({
      reviewPath: (
        409,
        refusal('limit_reached', {
          'bookingLimit': {'kind': 'clinic', 'own': null},
        }),
      ),
    }),
    tap(toReview),
  ),
  Shot(
    'book-by-phone',
    samerPage,
    () => withAnswers({
      reviewPath: (
        409,
        refusal('call_clinic', {'clinicPhone': '+963212123456'}),
      ),
    }),
    tap(toReview),
  ),
  Shot('book-guest', samerPage, () => doctorsApp(signedIn: false), tap(toWho)),
  Shot('book-offline', samerPage, doctorsApp, (tester, app) async {
    await tap(toReview)(tester, app);
    app.api.offline = true;
    await press(tester, 'ثبّت الموعد');
  }),
]);
