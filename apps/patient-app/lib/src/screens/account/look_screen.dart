import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/app/look.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/l10n/generated/app_words.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// «كالهاتف», «فاتح», «داكن».
String lookName(AppWords words, Brightness? look) => switch (look) {
  null => words.patientAppLookPhone,
  Brightness.light => words.patientAppLookLight,
  Brightness.dark => words.patientAppLookDark,
};

/// «المظهر».
class LookScreen extends ConsumerWidget {
  /// Light, dark or as the phone.
  const new({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final now = ref.watch(lookProvider);
    return AppPage(
      title: words.patientAppSettingsLook,
      fallback: Routes.account,
      children: [
        Stacked(
          children: [
            for (final look in [null, ...Brightness.values.reversed])
              ShifaOption(
                title: lookName(words, look),
                detail: look == null ? words.patientAppLookPhoneText : null,
                selected: look == now,
                onSelected: () => ref.read(lookProvider.notifier).choose(look),
              ),
          ],
        ),
        Say.small(words.patientAppLookSize),
      ],
    );
  }
}
