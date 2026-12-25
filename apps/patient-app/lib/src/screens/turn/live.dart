import 'dart:async';

import 'package:flutter/foundation.dart' show setEquals;
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/app/turn.dart';
import 'package:patient_app/src/screens/every.dart';

/// Keeps the figures of a screen near the clinic's: read at each signal of
/// the live channel, and by the clock while there is none.
class Live extends ConsumerStatefulWidget {
  /// Calls [onMoved] around [child].
  const new({
    required this.turns,
    required this.onMoved,
    required this.child,
    super.key,
  });

  /// With the channel open, only in case a signal was lost.
  static const _slow = Duration(minutes: 1);

  /// The appointments whose turns [child] shows.
  final Set<String> turns;

  /// Reads again.
  final VoidCallback onMoved;

  /// The screen.
  final Widget child;

  @override
  ConsumerState<Live> createState() => _LiveState();
}

class _LiveState extends ConsumerState<Live> {
  @override
  void initState() {
    super.initState();
    _follow();
  }

  @override
  void didUpdateWidget(Live old) {
    super.didUpdateWidget(old);
    if (!setEquals(old.turns, widget.turns)) _follow();
  }

  /// Not while the screens are being built.
  void _follow() => unawaited(
    Future.microtask(() {
      if (!mounted) return;
      ref.read(liveTurnsProvider.notifier).follow(widget.turns);
    }),
  );

  @override
  Widget build(BuildContext context) {
    ref.listen(turnSignalProvider, (_, _) => widget.onMoved());
    final open = ref.watch(liveTurnsProvider);
    return Every(
      open ? Live._slow : LiveTurns.period,
      onTick: () {
        widget.onMoved();
        if (!open) unawaited(ref.read(liveTurnsProvider.notifier).open());
      },
      child: widget.child,
    );
  }
}
