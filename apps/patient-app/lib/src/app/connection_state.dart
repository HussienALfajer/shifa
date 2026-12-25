import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/api/api_signals.dart';
import 'package:patient_app/src/api/connection.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/providers.dart';

/// Whether the server can be reached.
final onlineProvider = NotifierProvider<Online, bool>(Online.new);

/// Feeds the [ConnectionMonitor] and shows its state to the screens.
class Online extends Notifier<bool> {
  late ConnectionMonitor _monitor;

  @override
  bool build() {
    final monitor = _monitor = ConnectionMonitor(
      probe: () => ref.read(appConfigServiceProvider).fetch(),
      onChanged: ({required online}) {
        state = online;
        if (online) ref.read(appGateProvider.notifier).cameBack();
      },
    );
    final signals = ref
        .watch(apiSignalsProvider)
        .stream
        .listen(
          (signal) => switch (signal) {
            ServerReached() => monitor.reached(),
            ServerUnreached() => monitor.unreached(),
            AppTooOld() || SessionOver() || AccountLeaving() => null,
          },
        );
    final network = ref
        .watch(networkChangesProvider)
        .changes
        .listen((joined) => monitor.networkChanged(joined: joined));
    ref.onDispose(() {
      monitor.close();
      unawaited(signals.cancel());
      unawaited(network.cancel());
    });
    return monitor.online;
  }

  /// The app is behind another one.
  void pause() => _monitor.pause();

  /// The app is back.
  void resume() => _monitor.resume();
}
