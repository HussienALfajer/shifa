import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/messages.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/app/this_phone.dart';
import 'package:patient_app/src/data/devices/devices.dart';
import 'package:patient_app/src/screens/loaded_view.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/when.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// How notifications stand on this phone, and the one that tries them.
class NoticesScreen extends ConsumerStatefulWidget {
  /// «الإشعارات» of «حسابي».
  const new({super.key});

  @override
  ConsumerState<NoticesScreen> createState() => _NoticesScreenState();
}

class _NoticesScreenState extends ConsumerState<NoticesScreen> with Pressing {
  /// A test was sent: did it show?
  bool _tried = false;

  ThisPhoneNotices get _phone => ref.read(thisPhoneProvider.notifier);

  Future<void> _try() async {
    final sent = await press(
      _phone.tryOne,
      name: 'try',
      onError: (error) {
        if (!isRefused(error, 'push_off') && !isDown(error)) return false;
        ref
            .read(messageProvider.notifier)
            .say(
              Message(
                context.words.patientAppNoticesTestedFailed,
                tone: ShifaSnackbarTone.error,
              ),
            );
        return true;
      },
    );
    if (sent && mounted) setState(() => _tried = true);
  }

  void _seen() {
    setState(() => _tried = false);
    ref
        .read(messageProvider.notifier)
        .say(
          Message(
            context.words.patientAppNoticesTestedGood,
            tone: ShifaSnackbarTone.success,
          ),
        );
  }

  void _guide() {
    setState(() => _tried = false);
    unawaited(context.push(Routes.battery));
  }

  /// The phone's own question the first time; after a no, its settings.
  Future<void> _turnOn() => press(() async {
    if (ref.read(thisPhoneProvider).mayAsk) {
      await _phone.ask();
    } else {
      await ref.read(phoneProvider).openNoticeSettings();
    }
  });

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final notices = ref.watch(thisPhoneProvider);
    AppPage page(List<Widget> children, [List<Widget> foot = const []]) =>
        AppPage(
          title: words.patientAppSettingsNotices,
          fallback: Routes.account,
          foot: foot,
          children: children,
        );
    if (!notices.known) return page(const [Shapes(count: 2)]);
    if (_tried) {
      return page([
        ShifaNotice(
          tone: ShifaStatusTone.info,
          glyph: ShifaGlyphs.bell,
          title: words.patientAppNoticesTestedTitle,
          text: words.patientAppNoticesTestedText,
        ),
        Stacked(
          gap: context.shifa.spacing.space2,
          children: [
            MainButton(words.patientAppNoticesTestedYes, _seen),
            MainButton.second(words.patientAppNoticesTestedNo, _guide),
          ],
        ),
      ]);
    }
    if (notices.off) {
      return page(
        [
          ShifaNotice(
            tone: ShifaStatusTone.warning,
            glyph: ShifaGlyphs.bell,
            title: words.patientAppNoticesOffTitle,
            text: words.patientAppNoticesOffText,
          ),
          if (!notices.mayAsk) Say(words.patientAppNoticesOffHow),
        ],
        [
          MainButton(
            notices.mayAsk
                ? words.patientAppAllow
                : words.patientAppNoticesOpenSettings,
            _turnOn,
            busy: pressed == 'main',
          ),
        ],
      );
    }
    // Nothing below reaches a phone without a way for push.
    if (!notices.reached) return page(_state(notices));
    return page([..._state(notices), ..._switches(notices), _help()]);
  }

  List<Widget> _state(PhoneNotices notices) {
    final words = context.words;
    final now = ref.watch(nowProvider)();
    if (!notices.reached) {
      return [
        ShifaNotice(
          tone: ShifaStatusTone.info,
          glyph: ShifaGlyphs.bell,
          title: words.patientAppNoticesNoneTitle,
          text: words.patientAppNoticesNoneText,
        ),
      ];
    }
    final quiet = notices.channel == ChannelLevel.low;
    return [
      if (quiet) ...[
        ShifaNotice(
          tone: ShifaStatusTone.warning,
          glyph: ShifaGlyphs.bell,
          title: words.patientAppNoticesQuietTitle,
          text: words.patientAppNoticesQuietHow,
        ),
        MainButton(
          words.patientAppNoticesOpenSettings,
          _turnOn,
          busy: pressed == 'main',
        ),
      ] else if (notices.battery == BatteryUse.restricted)
        ShifaNotice(
          tone: ShifaStatusTone.warning,
          glyph: ShifaGlyphs.battery,
          title: words.patientAppBatteryStopsTitle,
          text: words.patientAppBatteryIntro,
        )
      else
        ShifaNotice(
          tone: ShifaStatusTone.success,
          glyph: ShifaGlyphs.success,
          title: words.patientAppNoticesOnTitle,
          text: switch (notices.lastReceiptAt) {
            null => words.patientAppNoticesOnNone,
            final at => words.patientAppNoticesOnLast(
              when: words.past(at, now),
            ),
          },
        ),
      MainButton.second(
        words.patientAppNoticesTry,
        _try,
        busy: pressed == 'try',
      ),
    ];
  }

  List<Widget> _switches(PhoneNotices notices) {
    final words = context.words;
    final spacing = context.shifa.spacing;
    return [
      ShifaRowList(
        rows: [
          for (final line in [
            ShifaSwitch(
              label: words.patientAppNoticesTurnSwitch,
              description: words.patientAppNoticesTurnSwitchText,
              value: notices.liveTurn,
              onChanged: (on) => unawaited(_phone.followTurn(on: on)),
            ),
            ShifaSwitch(
              label: words.patientAppNoticesLeaveSwitch,
              value: notices.leaveNow,
              onChanged: (on) => unawaited(_phone.tellWhenToLeave(on: on)),
            ),
          ])
            Padding(
              padding: EdgeInsetsDirectional.symmetric(
                horizontal: spacing.space4,
                vertical: spacing.space1,
              ),
              child: line,
            ),
        ],
      ),
      if (notices.channel != ChannelLevel.low &&
          notices.battery != BatteryUse.restricted)
        Say.small(words.patientAppNoticesAlways),
    ];
  }

  Widget _help() {
    final words = context.words;
    return ShifaRowList(
      rows: [
        ShifaRow(
          title: words.patientAppNoticesNothing,
          subtitle: words.patientAppNoticesNothingText,
          leading: const ShifaIconBox(ShifaGlyphs.battery),
          onPressed: _guide,
        ),
      ],
    );
  }
}
