import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/app/turn.dart';
import 'package:patient_app/src/screens/every.dart';

/// Keeps the figures of a screen near the clinic's: read at each signal of
/// the live channel, and by the clock while there is none.
class Live extends ConsumerWidget {
  /// Calls [onMoved] around [child].
  const new({required this.onMoved, required this.child, super.key});

  /// With the channel open, only in case a signal was lost.
  static const _slow = Duration(minutes: 1);

  /// Reads again.
  final VoidCallback onMoved;

  /// The screen.
  final Widget child;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    ref.listen(turnSignalProvider, (_, _) => onMoved());
    final open = ref.watch(liveTurnsProvider);
    return Every(
      open ? _slow : LiveTurns.period,
      onTick: () {
        onMoved();
        if (!open) unawaited(ref.read(liveTurnsProvider.notifier).open());
      },
      child: child,
    );
  }
}
