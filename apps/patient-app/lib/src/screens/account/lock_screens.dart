import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/cached.dart';
import 'package:patient_app/src/app/phone_lock.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/app/start.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// Whether the phone has a lock of its own; asked again when the app comes
/// back, from the settings where one is made.
final FutureProvider<bool> lockAvailableProvider =
    FutureProvider.autoDispose<bool>((ref) {
      ref.watch(resumedProvider);
      return ref.watch(phoneLockProvider).available();
    });

/// «قفل ملفي الطبي».
class LockScreen extends ConsumerStatefulWidget {
  /// The lock's switch.
  const new({super.key});

  @override
  ConsumerState<LockScreen> createState() => _LockScreenState();
}

class _LockScreenState extends ConsumerState<LockScreen> with Pressing {
  Future<void> _turn({required bool on}) => press(() async {
    // Whoever holds the open phone cannot take the lock off it, nor find out
    // too late that they cannot open it.
    final lock = ref.read(phoneLockProvider);
    if (!await lock.unlock(context.words.patientAppLockProve)) return;
    await ref.read(fileLockSettingProvider.notifier).turn(on: on);
  });

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final available = ref.watch(lockAvailableProvider).value ?? true;
    final on = ref.watch(fileLockSettingProvider);
    return AppPage(
      title: words.patientAppSettingsLock,
      fallback: Routes.account,
      children: [
        ShifaCard(
          child: ShifaSwitch(
            label: words.patientAppLockSwitch,
            description: words.patientAppLockSwitchText,
            value: on ?? false,
            onChanged: available && on != null && !busy
                ? (on) => _turn(on: on)
                : null,
          ),
        ),
        if (available)
          Say.quiet(words.patientAppLockText)
        else
          ShifaNotice(
            tone: ShifaStatusTone.info,
            glyph: ShifaGlyphs.info,
            title: words.patientAppLockNoneTitle,
            text: words.patientAppLockNoneText,
          ),
      ],
    );
  }
}

/// «تقفل ملفك الطبي ببصمتك؟», once, when the first charts are found.
class LockOfferScreen extends ConsumerStatefulWidget {
  /// The offer.
  const new({super.key});

  @override
  ConsumerState<LockOfferScreen> createState() => _LockOfferScreenState();
}

class _LockOfferScreenState extends ConsumerState<LockOfferScreen>
    with Pressing {
  void _on() => context.go(ref.read(afterSignInProvider));

  Future<void> _lock() async {
    var locked = false;
    await press(() async {
      final lock = ref.read(phoneLockProvider);
      if (!await lock.unlock(context.words.patientAppLockProve)) return;
      await ref.read(fileLockSettingProvider.notifier).turn(on: true);
      locked = true;
    });
    if (locked && mounted) _on();
  }

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    return AppPage(
      centred: true,
      onBack: _on,
      foot: [
        MainButton(words.patientAppLockOfferOn, _lock, busy: pressed == 'main'),
        MainButton.light(words.patientAppNotNow, _on),
      ],
      children: [
        OneThing(
          glyph: ShifaGlyphs.fingerprint,
          title: words.patientAppLockOfferTitle,
          lines: [words.patientAppLockOfferText],
        ),
      ],
    );
  }
}
