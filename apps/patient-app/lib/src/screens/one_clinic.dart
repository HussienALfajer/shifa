import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/app/session_proof.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// Why only one clinic is here, and the way to the others: the number is
/// confirmed by that clinic alone (ADR-0069).
class OneClinicNote extends ConsumerWidget {
  /// Under what that clinic has.
  const new({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    ref.watch(unfinishedProofProvider);
    return Stacked(
      gap: context.shifa.spacing.space2,
      children: [
        Say.quiet(context.words.patientAppHomeOneClinic),
        MainButton.second(
          context.words.patientAppProveGo,
          () => unawaited(context.push(Routes.phoneProof)),
        ),
      ],
    );
  }
}
