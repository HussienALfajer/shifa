import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/app/devices.dart';
import 'package:patient_app/src/app/messages.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/core/clinic_time.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/data/devices/devices.dart';
import 'package:patient_app/src/screens/loaded_view.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/sheets.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// «أجهزتي»: where the account is open, and the way to end one from here
/// (criteria 2, 43).
class DevicesScreen extends ConsumerStatefulWidget {
  /// The devices.
  const new({super.key});

  @override
  ConsumerState<DevicesScreen> createState() => _DevicesScreenState();
}

class _DevicesScreenState extends ConsumerState<DevicesScreen> with Pressing {
  String _name(MyDevice device) => switch (device.model) {
    null => context.words.patientAppDevicesUnknown,
    final model => ltr(model),
  };

  Future<void> _end(MyDevice device) async {
    final words = context.words;
    final name = _name(device);
    final yes = await confirmSheet(
      context,
      title: words.patientAppDevicesEndAsk(name: name),
      body: [Say(words.patientAppDevicesEndText)],
      confirm: words.patientAppDevicesEnd,
    );
    if (!yes || !mounted) return;
    final done = await press(
      name: device.id,
      () => ref.read(devicesProvider.notifier).end(device.id),
    );
    if (!done || !mounted) return;
    ref
        .read(messageProvider.notifier)
        .say(
          Message(
            words.patientAppDevicesEnded(name: name),
            tone: ShifaSnackbarTone.success,
          ),
        );
  }

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final loaded = ref.watch(devicesProvider);
    return LoadedPage<List<MyDevice>>(
      title: words.patientAppSettingsDevices,
      fallback: Routes.account,
      loaded: loaded,
      onRetry: ref.read(devicesProvider.notifier).refresh,
      builder: (context, devices) => AppPage(
        title: words.patientAppSettingsDevices,
        fallback: Routes.account,
        children: [
          if (loaded.stale) AsOf(loaded, now: ref.read(nowProvider)()),
          ShifaRowList(rows: [for (final device in devices) _row(device)]),
          Say.small(
            words.patientAppDevicesAfter(days: words.patientAppDays(count: 90)),
          ),
        ],
      ),
    );
  }

  Widget _row(MyDevice device) {
    final words = context.words;
    final last = words.patientAppDevicesLast(
      date: ltr(dateText(clinicTime(device.lastUsedAt))),
    );
    return ShifaRow(
      title: device.current ? words.patientAppDevicesThis : _name(device),
      subtitle: device.current ? _name(device) : null,
      detail: device.current ? words.patientAppDevicesNow : last,
      leading: const ShifaIconBox(ShifaGlyphs.device),
      chevron: false,
      end: device.current
          ? null
          : ShifaButton(
              label: words.patientAppDevicesEnd,
              variant: ShifaButtonVariant.ghost,
              loading: pressed == device.id,
              onPressed: () => _end(device),
            ),
    );
  }
}
