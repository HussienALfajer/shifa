import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/gate_state.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/core/clinic_time.dart';
import 'package:patient_app/src/screens/system/state_screen.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// How long a session lives without use: after it the server answers
/// `session_expired` (A-11b's screen contract, «Devices»).
const sessionIdleDays = 90;

/// A cold start's first moment: the app's ground and nothing else, so that
/// nothing flashes between the launch picture and the first screen.
class OpeningScreen extends StatelessWidget {
  /// The empty ground.
  const new({super.key});

  @override
  Widget build(BuildContext context) => Semantics(
    label: context.words.patientAppOpeningLabel,
    child: const SizedBox.expand(),
  );
}

/// «حدّث التطبيق», or that this phone cannot run the newest version.
class UpdateScreen extends ConsumerWidget {
  /// Too old.
  const new({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final gate = ref.watch(appGateProvider.select((state) => state.gate));
    final saved = ShifaButton(
      label: words.patientAppOpenSavedAppointments,
      variant: ShifaButtonVariant.ghost,
      expand: true,
      onPressed: () => context.push(Routes.saved),
    );
    if (gate case GateUpdate(phoneTooOld: true)) {
      return StateScreen(
        glyph: ShifaGlyphs.device,
        tone: ShifaIconBoxTone.quiet,
        title: words.patientAppPhoneOldTitle,
        lines: [words.patientAppPhoneOldText],
        actions: [
          ShifaButton(
            label: words.patientAppOpenSite,
            variant: ShifaButtonVariant.primary,
            expand: true,
            onPressed: () => _openSite(ref),
          ),
          saved,
        ],
      );
    }
    return StateScreen(
      glyph: ShifaGlyphs.download,
      title: words.patientAppUpdateTitle,
      lines: [words.patientAppUpdateText],
      actions: [
        ShifaButton(
          label: words.patientAppUpdateNow,
          variant: ShifaButtonVariant.primary,
          expand: true,
          onPressed: () => updateApp(ref),
        ),
        saved,
      ],
    );
  }

  static Future<void> _openSite(WidgetRef ref) async {
    await ref.read(phoneProvider).open(ref.read(environmentProvider).siteUrl);
  }
}

/// To where the newest version is: the phone's app store, or our site when
/// it was installed from there and the phone has none.
Future<void> updateApp(WidgetRef ref) async {
  if (await ref.read(phoneProvider).openAppStore()) return;
  await UpdateScreen._openSite(ref);
}

/// «نعود بعد قليل».
class MaintenanceScreen extends ConsumerWidget {
  /// The server is being worked on.
  const new({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final gate = ref.watch(appGateProvider.select((state) => state.gate));
    final until = gate is GateMaintenance ? gate.until : null;
    return StateScreen(
      glyph: ShifaGlyphs.settings,
      tone: ShifaIconBoxTone.quiet,
      title: words.patientAppMaintenanceTitle,
      lines: [
        if (until != null)
          words.patientAppMaintenanceText(time: clockText(clinicTime(until))),
      ],
      actions: [
        RetryButton(onRetry: ref.read(appGateProvider.notifier).retry),
        ShifaButton(
          label: words.patientAppOpenSaved,
          variant: ShifaButtonVariant.ghost,
          expand: true,
          onPressed: () => context.push(Routes.saved),
        ),
      ],
    );
  }
}

/// «ادخل من جديد»: the session is over and the phone's copy is erased.
class SignedOutScreen extends ConsumerWidget {
  /// Signed out by the server.
  const new({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final gate = ref.watch(appGateProvider.select((state) => state.gate));
    final expired = gate is! GateSignedOut || gate.reason == SessionEnd.expired;
    return StateScreen(
      glyph: expired ? ShifaGlyphs.lock : ShifaGlyphs.device,
      tone: ShifaIconBoxTone.quiet,
      title: expired
          ? words.patientAppExpiredTitle
          : words.patientAppEndedTitle,
      lines: [
        if (expired)
          words.patientAppExpiredText(days: '$sessionIdleDays')
        else
          words.patientAppEndedText,
      ],
      actions: [
        ShifaButton(
          label: expired
              ? words.patientAppSignInWithPhone
              : words.patientAppEndedSignIn,
          variant: ShifaButtonVariant.primary,
          expand: true,
          onPressed: ref.read(appGateProvider.notifier).leaveSignedOut,
        ),
      ],
    );
  }
}

/// «حدث خطأ»: the store did not open.
class FailedScreen extends ConsumerWidget {
  /// The app could not start.
  const new({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) =>
      ErrorScreen(onRetry: ref.read(appGateProvider.notifier).retry);
}

/// «حدث خطأ»: something failed that trying again may mend.
class ErrorScreen extends StatelessWidget {
  /// Failed; [onRetry] tries again.
  const new({required this.onRetry, this.supportCode, this.onHome, super.key});

  /// Tries again; the button is busy until it is done.
  final Future<void> Function() onRetry;

  /// What the patient reads to support, when a request failed.
  final String? supportCode;

  /// Goes to the home, when there is one.
  final VoidCallback? onHome;

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final code = supportCode;
    // Left to right inside the Arabic line, whatever stands beside it.
    final support = code == null
        ? ''
        : ' ${words.patientAppErrorSupport(code: '\u2066$code\u2069')}';
    final onHome = this.onHome;
    return StateScreen(
      glyph: ShifaGlyphs.warning,
      tone: ShifaIconBoxTone.warning,
      title: words.patientAppErrorTitle,
      lines: ['${words.patientAppErrorText}$support'],
      actions: [
        RetryButton(onRetry: onRetry),
        if (onHome != null)
          ShifaButton(
            label: words.patientAppGoHome,
            variant: ShifaButtonVariant.ghost,
            expand: true,
            onPressed: onHome,
          ),
      ],
    );
  }
}

/// «أعد المحاولة», busy while it tries.
class RetryButton extends StatefulWidget {
  /// Calls [onRetry].
  const new({required this.onRetry, super.key});

  /// Tries again.
  final Future<void> Function() onRetry;

  @override
  State<RetryButton> createState() => _RetryButtonState();
}

class _RetryButtonState extends State<RetryButton> {
  bool _busy = false;

  Future<void> _retry() async {
    setState(() => _busy = true);
    try {
      await widget.onRetry();
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => ShifaButton(
    label: context.words.patientAppRetry,
    busyLabel: context.words.patientAppLoading,
    variant: ShifaButtonVariant.primary,
    expand: true,
    loading: _busy,
    onPressed: _retry,
  );
}
