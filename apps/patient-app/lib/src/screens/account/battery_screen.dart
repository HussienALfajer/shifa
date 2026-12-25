import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/app/messages.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/app/this_phone.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/screens/account/battery_brand.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// «دليل البطارية»: what to change in the settings of each maker's phones.
/// Android is asked for no exemption (criterion 30).
class BatteryScreen extends ConsumerStatefulWidget {
  /// The guide, at this phone's maker.
  const new({super.key});

  @override
  ConsumerState<BatteryScreen> createState() => _BatteryScreenState();
}

class _BatteryScreenState extends ConsumerState<BatteryScreen> with Pressing {
  late BatteryBrand _brand = BatteryBrand.of(ref.read(phoneProvider).brand);

  Future<void> _try() async {
    final words = context.words;
    final messages = ref.read(messageProvider.notifier);
    final sent = await press(
      ref.read(thisPhoneProvider.notifier).tryOne,
      name: 'try',
      onError: (error) {
        if (!isRefused(error, 'push_off') && !isDown(error)) return false;
        messages.say(
          Message(
            words.patientAppNoticesTestedFailed,
            tone: ShifaSnackbarTone.error,
          ),
        );
        return true;
      },
    );
    if (sent) messages.say(Message(words.patientAppNoticesTestedTitle));
  }

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final spacing = context.shifa.spacing;
    final notices = ref.watch(thisPhoneProvider);
    return AppPage(
      title: words.patientAppBatteryTitle,
      fallback: Routes.notices,
      foot: [
        MainButton(
          words.patientAppBatteryOpen,
          ref.read(phoneProvider).openSettings,
        ),
        if (notices.reached && !notices.off)
          MainButton.light(
            words.patientAppNoticesTryAgain,
            _try,
            busy: pressed == 'try',
          ),
      ],
      children: [
        Say(words.patientAppBatteryIntro),
        Semantics(
          container: true,
          explicitChildNodes: true,
          label: words.patientAppBatteryBrand,
          child: Wrap(
            spacing: spacing.space2,
            children: [
              for (final brand in BatteryBrand.values)
                ShifaChip(
                  label: brand.label ?? words.patientAppBatteryOther,
                  selected: brand == _brand,
                  onSelected: (_) => setState(() => _brand = brand),
                ),
            ],
          ),
        ),
        Stacked(
          children: [
            for (final (i, step) in _brand.steps(words).indexed)
              _Step(i + 1, step),
          ],
        ),
        if (_brand == BatteryBrand.huawei)
          Say.quiet(words.patientAppBatteryNoGoogle),
        Say.small(words.patientAppBatteryMayDiffer),
      ],
    );
  }
}

class _Step extends StatelessWidget {
  const new(this.number, this.text);

  final int number;
  final String text;

  @override
  Widget build(BuildContext context) => MergeSemantics(
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: context.shifa.spacing.space3,
      children: [
        Say.strong(ltr('$number')),
        Expanded(child: Say(text)),
      ],
    ),
  );
}
