import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/app/sign_in.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// The first screen of a phone nobody is signed in on.
class WelcomeScreen extends ConsumerStatefulWidget {
  /// What the app does.
  const new({super.key});

  @override
  ConsumerState<WelcomeScreen> createState() => _WelcomeScreenState();
}

class _WelcomeScreenState extends ConsumerState<WelcomeScreen> {
  @override
  void initState() {
    super.initState();
    unawaited(_resume());
  }

  /// Android may have stopped the app while the code was being sent.
  Future<void> _resume() async {
    await null;
    if (!mounted) return;
    final goesOn = await ref.read(signInProvider.notifier).resume();
    if (goesOn && mounted) context.go(Routes.signIn);
  }

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final shifa = context.shifa;
    return AppPage(
      centred: true,
      foot: [
        MainButton(
          words.patientAppWelcomeStart,
          () => context.push(Routes.startPrivacy),
        ),
        MainButton.light(
          words.patientAppWelcomeBrowse,
          () => context.push(Routes.search),
        ),
      ],
      children: [
        Stacked(
          gap: shifa.spacing.space4,
          children: [
            Text(
              words.patientAppName,
              style: shifa.typography.titleDisplay.copyWith(
                color: shifa.colors.brandPrimary,
              ),
            ),
            Say.title(words.patientAppWelcomeTitle),
            ShifaFacts(
              facts: [
                ShifaFact(
                  ShifaGlyphs.clock,
                  words.patientAppWelcomeTurn,
                  words.patientAppWelcomeTurnText,
                ),
                ShifaFact(
                  ShifaGlyphs.calendarAdd,
                  words.patientAppWelcomeBook,
                  words.patientAppWelcomeBookText,
                ),
                ShifaFact(
                  ShifaGlyphs.document,
                  words.patientAppWelcomePapers,
                  words.patientAppWelcomePapersText,
                ),
              ],
            ),
          ],
        ),
      ],
    );
  }
}
