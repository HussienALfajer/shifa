import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/app/this_phone.dart';
import 'package:patient_app/src/screens/account/battery_brand.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// «ننبّهك حين يقترب الدور؟», after the first booking (criterion 30).
class AllowNoticesScreen extends ConsumerStatefulWidget {
  /// Before the way goes on to [then].
  const new({required this.then, super.key});

  /// Where the patient was going.
  final String then;

  @override
  ConsumerState<AllowNoticesScreen> createState() => _AllowNoticesScreenState();
}

class _AllowNoticesScreenState extends ConsumerState<AllowNoticesScreen>
    with Pressing {
  ThisPhoneNotices get _phone => ref.read(thisPhoneProvider.notifier);

  void _on() => context.go(widget.then);

  Future<void> _allow() async {
    final router = GoRouter.of(context);
    var allowed = false;
    await press(() async => allowed = await _phone.ask());
    if (!mounted) return;
    _on();
    // Phones that stop apps need one setting more: said while it matters.
    if (allowed && BatteryBrand.of(ref.read(phoneProvider).brand).stopsApps) {
      unawaited(router.push(Routes.battery));
    }
  }

  void _notNow() {
    unawaited(_phone.notNow());
    _on();
  }

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    return AppPage(
      centred: true,
      onBack: _notNow,
      foot: [
        MainButton(words.patientAppAllow, _allow, busy: pressed == 'main'),
        MainButton.light(words.patientAppNotNow, _notNow),
      ],
      children: [
        OneThing(
          glyph: ShifaGlyphs.bellRing,
          title: words.patientAppAllowTitle,
          lines: [words.patientAppAllowText(count: 3)],
        ),
      ],
    );
  }
}
