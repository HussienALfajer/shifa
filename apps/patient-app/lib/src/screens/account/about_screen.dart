import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// «عن التطبيق»: the name, the version, the licences and whom to call.
class AboutScreen extends ConsumerWidget {
  /// About this app.
  const new({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final shifa = context.shifa;
    final spacing = shifa.spacing;
    final words = context.words;
    final phone = ref.watch(phoneProvider);
    final support = ref.watch(
      appGateProvider.select((state) => state.config?.supportPhone),
    );
    return Column(
      children: [
        ShifaAppBar(
          title: words.patientAppAboutTitle,
          backLabel: words.patientAppBack,
          onBack: () => context.pop(),
        ),
        Expanded(
          child: SingleChildScrollView(
            padding: EdgeInsetsDirectional.symmetric(
              horizontal: spacing.space4,
              vertical: spacing.space5,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  words.patientAppName,
                  style: shifa.typography.titleDisplay.copyWith(
                    color: shifa.colors.brandPrimary,
                  ),
                ),
                Text(
                  words.patientAppAboutVersion(
                    version: '\u2066${phone.appVersion}\u2069',
                  ),
                  style: shifa.typography.paragraphData.copyWith(
                    color: shifa.colors.textMuted,
                  ),
                ),
                SizedBox(height: spacing.space5),
                ShifaRowList(
                  rows: [
                    ShifaRow(
                      title: words.patientAppLicencesTitle,
                      leading: const ShifaIconBox(ShifaGlyphs.document),
                      onPressed: () => context.go(Routes.licences),
                    ),
                    if (support != null)
                      ShifaRow(
                        title: words.patientAppContactUs,
                        leading: const ShifaIconBox(ShifaGlyphs.phone),
                        onPressed: () =>
                            phone.open(Uri(scheme: 'tel', path: support)),
                      ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
