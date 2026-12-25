import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/appointments.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// The way to the inbox, on the tabs drawn with it (all but «ملفي»), with
/// how many lines were not read.
class InboxBell extends ConsumerWidget {
  /// The bell.
  const new({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) => ShifaIconButton(
    glyph: ShifaGlyphs.bell,
    label: context.words.patientAppInboxOpen,
    count: ref.watch(homeProvider.select((home) => home.value?.unread ?? 0)),
    onPressed: () => unawaited(context.push(Routes.inbox)),
  );
}
