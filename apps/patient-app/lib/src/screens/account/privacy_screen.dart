import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/account.dart';
import 'package:patient_app/src/app/family.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// «الخصوصية».
class PrivacyScreen extends ConsumerWidget {
  /// What was agreed to, who sees it, and the way to delete it.
  const new({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final account = ref.watch(accountProvider).value;
    final holder = ref.watch(
      familyProvider.select((family) => family.value?.holder?.id),
    );
    return AppPage(
      title: words.patientAppSettingsPrivacy,
      fallback: Routes.account,
      children: [
        ShifaRowList(
          rows: [
            ShifaRow(
              title: words.patientAppPrivacyTextTitle,
              subtitle: switch (account) {
                null => null,
                _ when account.mustAgree => words.patientAppPrivacyMustAgree,
                _ => words.patientAppPrivacyAgreed(
                  version: ltr('${account.agreed}'),
                ),
              },
              leading: const ShifaIconBox(ShifaGlyphs.document),
              onPressed: () => unawaited(
                context.push(
                  account?.mustAgree ?? false
                      ? Routes.reconsent
                      : Routes.privacyText,
                ),
              ),
            ),
            ShifaRow(
              title: words.patientAppPrivacyClinics,
              subtitle: account == null
                  ? null
                  : words.patientAppClinicsCount(count: account.sharedClinics),
              leading: const ShifaIconBox(ShifaGlyphs.buildings),
              onPressed: holder == null
                  ? null
                  : () => unawaited(context.push(Routes.health(holder))),
            ),
          ],
        ),
        ShifaRowList(
          rows: [
            ShifaRow(
              title: words.patientAppDeleteOpen,
              leading: const ShifaIconBox(ShifaGlyphs.trash),
              onPressed: () => unawaited(context.push(Routes.delete)),
            ),
          ],
        ),
      ],
    );
  }
}
