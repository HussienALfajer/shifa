import 'package:flutter/widgets.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/account_routes.dart';
import 'package:patient_app/src/app/file_routes.dart';
import 'package:patient_app/src/app/gate_state.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/app/start.dart';
import 'package:patient_app/src/screens/account/about_screen.dart';
import 'package:patient_app/src/screens/account/account_screen.dart';
import 'package:patient_app/src/screens/account/licences_screen.dart';
import 'package:patient_app/src/screens/appointments/appointments_screen.dart';
import 'package:patient_app/src/screens/file/file_screen.dart';
import 'package:patient_app/src/screens/home/home_screen.dart';
import 'package:patient_app/src/screens/search/search_screen.dart';
import 'package:patient_app/src/screens/shell/shell_screen.dart';
import 'package:patient_app/src/screens/system/gate_screens.dart';
import 'package:patient_app/src/screens/system/saved_screen.dart';
import 'package:patient_app/src/screens/system/state_screen.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// Where [gate] keeps the patient; null when the app is open.
String? gateRoute(Gate gate) => switch (gate) {
  GateOpening() => Routes.opening,
  GateFailed() => Routes.failed,
  GateUpdate() => Routes.update,
  GateMaintenance() => Routes.maintenance,
  GateSignedOut() => Routes.signedOut,
  GateOpen() => null,
};

const Set<String> _gateRoutes = {
  Routes.opening,
  Routes.failed,
  Routes.update,
  Routes.maintenance,
  Routes.signedOut,
  Routes.saved,
};

/// The app's router: five tabs, the screens above them, and those of the
/// gate and of an [entry] without an account, which no address can go around.
GoRouter buildRouter(ValueNotifier<Entry> entry, {String? initialLocation}) {
  // Where the patient was going when the gate closed (a notification opened
  // the app): they arrive there once it opens.
  // Every way out of the open app writes it anew, so it is never an old one.
  String? wanted;
  return GoRouter(
    initialLocation: initialLocation ?? Routes.home,
    // Never where another app says: only our own notices and links open one.
    overridePlatformDefaultLocation: true,
    refreshListenable: entry,
    redirect: (context, state) {
      final at = state.matchedLocation;
      final Entry(:gate, :redirect) = entry.value;
      final must = gateRoute(gate);
      if (must == null) {
        // Redirected again from there, when the entry does not open it.
        return _gateRoutes.contains(at) ? wanted ?? Routes.home : redirect(at);
      }
      if (!_gateRoutes.contains(at)) wanted = state.uri.toString();
      // Another account, or none, may come next: it starts at the home.
      if (gate is GateSignedOut) wanted = null;
      final savedToo = gate is GateUpdate || gate is GateMaintenance;
      if (at == must || (savedToo && at == Routes.saved)) return null;
      return must;
    },
    errorPageBuilder: (context, state) => _page(state, const NotFoundScreen()),
    routes: [
      StatefulShellRoute.indexedStack(
        pageBuilder: (context, state, tabs) =>
            _page(state, ShellScreen(tabs: tabs)),
        branches: [
          _tab(Routes.home, const HomeScreen()),
          _tab(Routes.appointments, const AppointmentsScreen()),
          _tab(Routes.search, const SearchScreen()),
          _tab(Routes.file, const FileTab()),
          _tab(Routes.account, const AccountScreen(), [
            _route('about', (_) => const AboutScreen(), [
              _route('licences', (_) => const LicencesScreen(), [
                _route(
                  ':package',
                  (state) =>
                      LicenceScreen(package: state.pathParameters['package']!),
                ),
              ]),
            ]),
          ]),
        ],
      ),
      ...settingsRoutes(_route),
      ...startRoutes(_route),
      ...familyRoutes(_route),
      ...fileRoutes(_route),
      ...doctorRoutes(_route),
      ...visitRoutes(_route),
      _route(Routes.opening, (_) => const OpeningScreen()),
      _route(Routes.failed, (_) => const FailedScreen()),
      _route(Routes.update, (_) => const UpdateScreen()),
      _route(Routes.maintenance, (_) => const MaintenanceScreen()),
      _route(Routes.signedOut, (_) => const SignedOutScreen()),
      _route(Routes.saved, (_) => const SavedScreen()),
    ],
  );
}

StatefulShellBranch _tab(
  String path,
  Widget screen, [
  List<RouteBase> routes = const [],
]) => StatefulShellBranch(routes: [_route(path, (_) => screen, routes)]);

GoRoute _route(
  String path,
  Widget Function(GoRouterState state) screen, [
  List<RouteBase> routes = const [],
]) => GoRoute(
  path: path,
  pageBuilder: (context, state) => _page(state, screen(state)),
  routes: routes,
);

/// Screens fade in place of each other; none slides, and with reduced motion
/// they change at once. Each stands on the app's ground.
Page<void> _page(GoRouterState state, Widget child) =>
    _FadePage(key: state.pageKey, name: state.fullPath, child: child);

class _FadePage extends Page<void> {
  const new({required this.child, super.key, super.name});

  final Widget child;

  @override
  Route<void> createRoute(BuildContext context) {
    final motion = context.shifa.motion;
    final time = ShifaMotion.duration(context, motion.base);
    return PageRouteBuilder<void>(
      settings: this,
      transitionDuration: time,
      reverseTransitionDuration: time,
      pageBuilder: (context, _, _) => ColoredBox(
        color: context.shifa.colors.bgApp,
        // The page of this moment, not of the route's first build.
        child: (ModalRoute.settingsOf(context)! as _FadePage).child,
      ),
      transitionsBuilder: (context, animation, _, child) => FadeTransition(
        opacity: CurvedAnimation(parent: animation, curve: motion.enter),
        child: child,
      ),
    );
  }
}

/// An address this version does not know, such as one from a newer app.
class NotFoundScreen extends StatelessWidget {
  /// Nothing here.
  const new({super.key});

  @override
  Widget build(BuildContext context) => StateScreen(
    glyph: ShifaGlyphs.search,
    tone: ShifaIconBoxTone.quiet,
    title: context.words.patientAppNotFoundTitle,
    lines: [context.words.patientAppNotFoundText],
    actions: [
      ShifaButton(
        label: context.words.patientAppGoHome,
        variant: ShifaButtonVariant.primary,
        expand: true,
        onPressed: () => context.go(Routes.home),
      ),
    ],
  );
}
