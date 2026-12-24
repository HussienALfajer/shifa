import 'dart:async';

import 'package:connectivity_plus/connectivity_plus.dart';

/// Says when the phone joins or leaves a network. It cannot say whether the
/// server answers: a network without internet is a network too.
abstract interface class NetworkChanges {
  /// True after joining a network, false after leaving the last one.
  Stream<bool> get changes;
}

/// The phone's own.
class PhoneNetworkChanges implements NetworkChanges {
  /// The phone's network.
  const new();

  @override
  Stream<bool> get changes => Connectivity().onConnectivityChanged.map(
    (all) => all.any((one) => one != ConnectivityResult.none),
  );
}

/// Whether the server can be reached, from what really happened to requests.
/// While it cannot, it is asked again: soon at first, then less often, and at
/// once when the phone joins a network or the app comes back.
class ConnectionMonitor {
  /// Calls [probe] to ask the server and [onChanged] when the state changes.
  new({
    required this.probe,
    required this.onChanged,
    this.firstWait = const Duration(seconds: 5),
    this.lastWait = const Duration(minutes: 1),
  });

  /// Asks the server anything; its answer comes back through [reached] or
  /// [unreached].
  final Future<void> Function() probe;

  /// Told the new state.
  final void Function({required bool online}) onChanged;

  /// The wait before the first new question.
  final Duration firstWait;

  /// The longest wait.
  final Duration lastWait;

  bool _online = true;
  bool _paused = false;
  bool _closed = false;
  bool _probing = false;
  Timer? _timer;
  late Duration _wait = firstWait;

  /// Whether the last request reached the server. True until one did not, so
  /// that a cold start never opens with the band of no connection.
  bool get online => _online;

  /// A request was answered.
  void reached() {
    _timer?.cancel();
    _wait = firstWait;
    _set(online: true);
  }

  /// A request was not answered.
  void unreached() {
    if (_closed) return;
    _set(online: false);
    _schedule();
  }

  /// The phone joined ([joined]) or left its network.
  void networkChanged({required bool joined}) {
    if (!joined) return unreached();
    _wait = firstWait;
    if (!_online) unawaited(_ask());
  }

  /// The app is behind another one: nothing is asked.
  void pause() {
    _paused = true;
    _timer?.cancel();
  }

  /// The app is back.
  void resume() {
    _paused = false;
    _wait = firstWait;
    if (!_online) unawaited(_ask());
  }

  /// Asks nothing more.
  void close() {
    _closed = true;
    _timer?.cancel();
  }

  void _set({required bool online}) {
    if (_closed || online == _online) return;
    _online = online;
    onChanged(online: online);
  }

  void _schedule() {
    if (_paused || _closed || _probing) return;
    _timer?.cancel();
    _timer = Timer(_wait, () => unawaited(_ask()));
    _wait = _wait * 2 > lastWait ? lastWait : _wait * 2;
  }

  Future<void> _ask() async {
    if (_probing || _paused || _closed) return;
    _timer?.cancel();
    _probing = true;
    try {
      await probe();
    } on Object {
      // Its answer came through `reached` or `unreached`.
    } finally {
      _probing = false;
      if (!_online) _schedule();
    }
  }
}
