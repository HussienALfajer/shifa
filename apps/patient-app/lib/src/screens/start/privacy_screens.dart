import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/account.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/app/sign_in.dart';
import 'package:patient_app/src/core/clinic_time.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/data/account/privacy_text.dart';
import 'package:patient_app/src/screens/loaded_view.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// «خصوصيتك»: what happens to the patient's data, before their number is
/// asked.
class StartPrivacyScreen extends ConsumerWidget {
  /// Before the first sign-in.
  const new({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final text = ref.watch(privacyProvider);
    final value = text.value;
    return AppPage(
      title: words.patientAppPrivacyTitle,
      fallback: Routes.welcome,
      band: words.patientAppSignInOffline,
      foot: [
        // Nobody agrees to a text the phone could not read.
        if (value == null && text.failed)
          MainButton(
            words.patientAppRetry,
            ref.read(privacyProvider.notifier).refresh,
          )
        else
          MainButton(
            words.patientAppPrivacyAgree,
            value == null
                ? null
                : () {
                    ref.read(signInProvider.notifier).agree(value.version);
                    // Not on top of this page: a signed-in patient is sent
                    // away from it, and with it from what stands above.
                    context.go(Routes.signIn);
                  },
            busy: value == null,
          ),
      ],
      children: [
        Say(words.patientAppPrivacyIntro),
        ShifaFacts(
          facts: [
            ShifaFact(
              ShifaGlyphs.person,
              words.patientAppPrivacyKept,
              words.patientAppPrivacyKeptText,
            ),
            ShifaFact(
              ShifaGlyphs.buildings,
              words.patientAppPrivacyClinic,
              words.patientAppPrivacyClinicText,
            ),
            ShifaFact(ShifaGlyphs.shield, words.patientAppPrivacyNoAds),
            ShifaFact(
              ShifaGlyphs.trash,
              words.patientAppPrivacyDelete,
              words.patientAppPrivacyDeleteText,
            ),
          ],
        ),
        const _ReadAll(),
        if (value != null) _VersionLine(value),
      ],
    );
  }
}

class _ReadAll extends StatelessWidget {
  const new();

  @override
  Widget build(BuildContext context) => Align(
    alignment: AlignmentDirectional.centerStart,
    child: ShifaButton(
      label: context.words.patientAppPrivacyReadAll,
      variant: ShifaButtonVariant.ghost,
      onPressed: () => context.push(Routes.privacyText),
    ),
  );
}

class _VersionLine extends StatelessWidget {
  const new(this.text);

  final PrivacyTextNow text;

  @override
  Widget build(BuildContext context) => Say.small(
    context.words.patientAppPrivacyVersion(
      version: '${text.version}',
      date: ltr(dateText(text.date)),
    ),
  );
}

/// «نص الخصوصية», whole.
class PrivacyTextScreen extends ConsumerWidget {
  /// The text in force.
  const new({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final spacing = context.shifa.spacing;
    return LoadedPage<PrivacyTextNow>(
      title: context.words.patientAppPrivacyTextTitle,
      loaded: ref.watch(privacyProvider),
      onRetry: ref.read(privacyProvider.notifier).refresh,
      builder: (context, text) => AppPage(
        title: context.words.patientAppPrivacyTextTitle,
        lazy: true,
        children: [
          for (final (title, paragraphs) in text.sections)
            Stacked(
              gap: spacing.space2,
              children: [
                Say.heading(title),
                for (final paragraph in paragraphs) Say(paragraph),
              ],
            ),
          _VersionLine(text),
        ],
      ),
    );
  }
}

/// «تغيّر نص الخصوصية»: what is new, to agree to or not. Without it papers
/// stay readable and the account can be deleted, and nothing is booked.
class ReconsentScreen extends ConsumerStatefulWidget {
  /// After the text changed.
  const new({super.key});

  @override
  ConsumerState<ReconsentScreen> createState() => _ReconsentScreenState();
}

class _ReconsentScreenState extends ConsumerState<ReconsentScreen>
    with Pressing {
  Future<void> _agree(PrivacyTextNow text) async {
    final agreed = await press(
      () => ref.read(accountProvider.notifier).agree(text.version),
      onError: (error) {
        // It changed again since it was read: the newer one is shown.
        if (!isRefused(error, 'privacy_changed')) return false;
        ref.read(privacyProvider.notifier).refresh().ignore();
        return true;
      },
    );
    if (agreed && mounted) context.pop(true);
  }

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    return LoadedPage<PrivacyTextNow>(
      title: words.patientAppReconsentTitle,
      loaded: ref.watch(privacyProvider),
      onRetry: ref.read(privacyProvider.notifier).refresh,
      builder: (context, text) => AppPage(
        title: words.patientAppReconsentTitle,
        foot: [
          MainButton(
            words.patientAppPrivacyAgree,
            () => _agree(text),
            busy: busy,
          ),
          MainButton.light(
            words.patientAppNotNow,
            busy ? null : () => context.pop(false),
          ),
        ],
        children: [
          Say(words.patientAppReconsentIntro(date: ltr(dateText(text.date)))),
          if (text.changes.isNotEmpty)
            ShifaCard(
              child: ShifaFacts(
                facts: [
                  for (final change in text.changes)
                    ShifaFact(ShifaGlyphs.info, change),
                ],
              ),
            ),
          const _ReadAll(),
          Say.quiet(words.patientAppReconsentWithout),
        ],
      ),
    );
  }
}
