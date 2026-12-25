import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/app/cached.dart';

/// Calls [onTick] again and again while its screen is seen, and at once when
/// the app comes back from behind another one.
class Every extends ConsumerStatefulWidget {
  /// Every [period].
  const new(
    this.period, {
    required this.onTick,
    required this.child,
    super.key,
  });

  /// The time between two.
  final Duration period;

  /// What is done.
  final VoidCallback onTick;

  /// The screen.
  final Widget child;

  @override
  ConsumerState<Every> createState() => _EveryState();
}

class _EveryState extends ConsumerState<Every> {
  late Timer _timer;

  @override
  void initState() {
    super.initState();
    _timer = _start();
  }

  Timer _start() => Timer.periodic(widget.period, (_) => _tick());

  void _tick() {
    final app = WidgetsBinding.instance.lifecycleState;
    final seen =
        app == null ||
        app == AppLifecycleState.resumed ||
        app == AppLifecycleState.inactive;
    if (seen && mounted && TickerMode.valuesOf(context).enabled) {
      widget.onTick();
    }
  }

  @override
  void didUpdateWidget(Every old) {
    super.didUpdateWidget(old);
    if (old.period == widget.period) return;
    _timer.cancel();
    _timer = _start();
  }

  @override
  void dispose() {
    _timer.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    ref.listen(resumedProvider, (_, _) => widget.onTick());
    return widget.child;
  }
}
