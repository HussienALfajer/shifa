import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/account_routes.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/data/health/person_health.dart';
import 'package:patient_app/src/screens/file/health_screen.dart';
import 'package:patient_app/src/screens/file/health_sharing_screen.dart';
import 'package:patient_app/src/screens/file/health_topic_screen.dart';
import 'package:patient_app/src/screens/file/openings_screen.dart';
import 'package:patient_app/src/screens/file/paper_screen.dart';
import 'package:patient_app/src/screens/file/pharmacy_screen.dart';

String _person(GoRouterState state) => state.pathParameters['personId']!;
String _paper(GoRouterState state) => state.pathParameters['paperId']!;

/// The medical file (boards `A11bFile`, `A11bHealth`), above the tabs.
List<GoRoute> fileRoutes(MakeRoute route) => [
  route(Routes.paper(':paperId'), (state) => PaperScreen(id: _paper(state))),
  route(
    Routes.pharmacy(':paperId'),
    (state) => PharmacyScreen(id: _paper(state)),
  ),
  route(
    Routes.health(':personId'),
    (state) => HealthScreen(personId: _person(state)),
  ),
  route(
    Routes.healthTopic(':personId', ':topic'),
    (state) => switch (HealthTopic.values
        .asNameMap()[state.pathParameters['topic']]) {
      null => HealthScreen(personId: _person(state)),
      final topic => HealthTopicScreen(personId: _person(state), topic: topic),
    },
  ),
  route(
    Routes.healthSharing(':personId'),
    (state) => HealthSharingScreen(personId: _person(state)),
  ),
  route(
    Routes.openings(':personId'),
    (state) => OpeningsScreen(personId: _person(state)),
  ),
];
