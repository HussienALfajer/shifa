import 'dart:async';

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/cached.dart';
import 'package:patient_app/src/app/connection_state.dart';
import 'package:patient_app/src/app/file_lock.dart';
import 'package:patient_app/src/app/gate_state.dart';
import 'package:patient_app/src/app/links.dart';
import 'package:patient_app/src/app/look.dart';
import 'package:patient_app/src/app/papers.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/router.dart';
import 'package:patient_app/src/app/start.dart';
import 'package:patient_app/src/app/this_phone.dart';
import 'package:patient_app/src/l10n/generated/app_words.dart';
import 'package:patient_app/src/notices/hearing.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// The app: Arabic, right to left, light or dark as the phone is, its text as
/// large as the phone asks up to twice (criterion 33).
class PatientApp extends ConsumerStatefulWidget {
  /// The app, opened at [initialLocation] or at the home.
  const new({this.initialLocation, super.key});

  /// Where a notification leads.
  final String? initialLocation;

  /// The largest text the screens are drawn for.
  static const double maxTextScale = 2;

  @override
  ConsumerState<PatientApp> createState() => _PatientAppState();
}

class _PatientAppState extends ConsumerState<PatientApp> {
  final _entry = ValueNotifier<Entry>(const Entry(gate: GateOpening()));
  late final GoRouter _router = buildRouter(
    _entry,
    initialLocation: widget.initialLocation,
  );
  late final AppLifecycleListener _life;
  late final Hearing _hearing;

  @override
  void initState() {
    super.initState();
    _life = AppLifecycleListener(onHide: _left, onShow: _returned);
    ref
      ..listenManual(
        entryProvider,
        (_, entry) => _entry.value = entry,
        fireImmediately: true,
      )
      // Alive as long as the app is, whichever screen is open.
      ..listenManual(onlineProvider, (_, _) {})
      ..listenManual(fileLockProvider, (_, _) {})
      // What a clinic took back goes from the phone at the next contact, not
      // when the file is opened next (criterion 23).
      ..listenManual(papersProvider, (_, _) {})
      ..listenManual(thisPhoneProvider, (_, _) {});
    _hearing = Hearing(ref.read, _open, _ready);
    final links = ref.read(siteLinksProvider)..listen(_openLink);
    unawaited(
      links.startedBy().then((link) {
        if (link != null) _openLink(link);
      }),
    );
  }

  void _openLink(Uri link) {
    if (!mounted) return;
    final way = wayOfLink(link, ref.read(environmentProvider).siteUrl);
    if (way != null) _open(way);
  }

  /// Waits for the gate; true when it is open.
  Future<bool> _ready() async {
    final decided = Completer<Gate>();
    void look() {
      final gate = _entry.value.gate;
      if (gate is! GateOpening && !decided.isCompleted) decided.complete(gate);
    }

    _entry.addListener(look);
    look();
    final gate = await decided.future;
    if (!mounted) return false;
    _entry.removeListener(look);
    return gate is GateOpen;
  }

  /// Opens [way] from a notification, over the screen that is there.
  void _open(String way) {
    if (!mounted) return;
    final at = _router.state.uri.toString();
    if (at == way) return;
    if (ref.read(appGateProvider).gate is GateOpen) {
      unawaited(_router.push(way));
    } else {
      _router.go(way);
    }
  }

  void _left() {
    ref.read(fileLockProvider.notifier).left();
    ref.read(onlineProvider.notifier).pause();
  }

  void _returned() {
    ref.read(fileLockProvider.notifier).returned();
    ref.read(onlineProvider.notifier).resume();
    ref.read(appGateProvider.notifier).cameBack();
    ref.read(resumedProvider.notifier).returned();
  }

  @override
  void dispose() {
    _hearing.stop();
    _life.dispose();
    _router.dispose();
    _entry.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final look =
        ref.watch(lookProvider) ?? MediaQuery.platformBrightnessOf(context);
    final dark = look == Brightness.dark;
    final theme = dark ? ShifaThemeData.dark() : ShifaThemeData.light();
    return ShifaTheme(
      data: theme,
      child: WidgetsApp.router(
        routerConfig: _router,
        color: theme.colors.bgApp,
        onGenerateTitle: (context) => AppWords.of(context).patientAppName,
        locale: const Locale('ar'),
        supportedLocales: const [Locale('ar')],
        localizationsDelegates: const [
          AppWords.delegate,
          GlobalWidgetsLocalizations.delegate,
        ],
        debugShowCheckedModeBanner: false,
        builder: (context, child) => AnnotatedRegion<SystemUiOverlayStyle>(
          value: _bars(theme, dark: dark),
          child: MediaQuery.withClampedTextScaling(
            maxScaleFactor: PatientApp.maxTextScale,
            child: ColoredBox(color: theme.colors.bgApp, child: child),
          ),
        ),
      ),
    );
  }
}

/// The system's bars lie over the app: clear, their icons read on its ground.
SystemUiOverlayStyle _bars(ShifaThemeData theme, {required bool dark}) {
  final clear = theme.colors.bgApp.withValues(alpha: 0);
  final icons = dark ? Brightness.light : Brightness.dark;
  return SystemUiOverlayStyle(
    statusBarColor: clear,
    statusBarIconBrightness: icons,
    statusBarBrightness: dark ? Brightness.dark : Brightness.light,
    systemNavigationBarColor: clear,
    systemNavigationBarIconBrightness: icons,
    systemNavigationBarContrastEnforced: false,
  );
}
