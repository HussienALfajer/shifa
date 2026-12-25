import 'package:flutter/widgets.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/screens/appointments/appointment_screen.dart';
import 'package:patient_app/src/screens/appointments/move_screen.dart';
import 'package:patient_app/src/screens/book/book_screen.dart';
import 'package:patient_app/src/screens/doctor/clinic_screen.dart';
import 'package:patient_app/src/screens/doctor/doctor_screen.dart';
import 'package:patient_app/src/screens/family/charts_screens.dart';
import 'package:patient_app/src/screens/family/consent_screens.dart';
import 'package:patient_app/src/screens/family/family_screen.dart';
import 'package:patient_app/src/screens/family/person_edit_screen.dart';
import 'package:patient_app/src/screens/family/person_screen.dart';
import 'package:patient_app/src/screens/family/viewers_screens.dart';
import 'package:patient_app/src/screens/search/search_screen.dart';
import 'package:patient_app/src/screens/start/me_screens.dart';
import 'package:patient_app/src/screens/start/privacy_screens.dart';
import 'package:patient_app/src/screens/start/sign_in_screen.dart';
import 'package:patient_app/src/screens/start/welcome_screen.dart';
import 'package:patient_app/src/screens/turn/check_in_screen.dart';
import 'package:patient_app/src/screens/turn/turn_screen.dart';

/// Makes the router's route of a path and its screen.
typedef MakeRoute = GoRoute Function(
  String path,
  Widget Function(GoRouterState state) screen,
);

/// Signing in and the first steps of an account (board `A11bStart`).
List<GoRoute> startRoutes(MakeRoute route) => [
  route(Routes.welcome, (_) => const WelcomeScreen()),
  route(Routes.startPrivacy, (_) => const StartPrivacyScreen()),
  route(Routes.privacyText, (_) => const PrivacyTextScreen()),
  route(Routes.reconsent, (_) => const ReconsentScreen()),
  route(Routes.signIn, (_) => const SignInScreen()),
  route(Routes.me, (_) => const MeScreen()),
  route(Routes.recover, (_) => const RecoverScreen()),
  route(Routes.found, (_) => const FoundScreen()),
  route(Routes.restore, (_) => const RestoreScreen()),
];

/// Doctors, clinics and booking (boards `A11bSearch`, `A11bDoctor`,
/// `A11bBook`); all but the favourites are open without an account.
List<GoRoute> doctorRoutes(MakeRoute route) => [
  route(Routes.favourites, (_) => const FavouritesScreen()),
  route(
    Routes.doctor(':address', ':slug'),
    (state) => DoctorScreen((
      address: state.pathParameters['address']!,
      slug: state.pathParameters['slug']!,
      branch: state.uri.queryParameters['branch'],
    )),
  ),
  route(
    Routes.clinic(':address'),
    (state) => ClinicScreen(state.pathParameters['address']!),
  ),
  route(Routes.book, (_) => const BookScreen()),
];

String _visit(GoRouterState state) => state.pathParameters['appointmentId']!;

/// An appointment, its live turn, and arriving (boards `A11bAppointments`,
/// `A11bLive`).
List<GoRoute> visitRoutes(MakeRoute route) => [
  route(
    Routes.appointment(':appointmentId'),
    (state) => AppointmentScreen(_visit(state)),
  ),
  route(
    Routes.moveAppointment(':appointmentId'),
    (state) => MoveScreen(_visit(state)),
  ),
  route(Routes.turn(':appointmentId'), (state) => TurnScreen(_visit(state))),
  route(
    Routes.checkIn(':appointmentId'),
    (state) => CheckInScreen(_visit(state)),
  ),
];

String _person(GoRouterState state) => state.pathParameters['personId']!;

/// The family and who sees whose file (board `A11bFamily`).
List<GoRoute> familyRoutes(MakeRoute route) => [
  route(Routes.family, (_) => const FamilyScreen()),
  route(Routes.familyAdd, (_) => const PersonEditScreen()),
  route(Routes.charts, (_) => const ChartsScreen()),
  route(
    Routes.chart(':chartId'),
    (state) => MatchScreen(chartId: state.pathParameters['chartId']!),
  ),
  route(
    Routes.person(':personId'),
    (state) => PersonScreen(personId: _person(state)),
  ),
  route(
    Routes.personEdit(':personId'),
    (state) => PersonEditScreen(personId: _person(state)),
  ),
  route(
    Routes.consent(':personId'),
    (state) => ConsentScreen(personId: _person(state)),
  ),
  route(
    Routes.consentAtClinic(':personId'),
    (state) => ConsentAtClinicScreen(personId: _person(state)),
  ),
  route(
    Routes.consentCode(':personId'),
    (state) => ConsentCodeScreen(personId: _person(state)),
  ),
  route(Routes.viewers, (_) => const ViewersScreen()),
  route(Routes.viewersGive, (_) => const GiveConsentScreen()),
];
