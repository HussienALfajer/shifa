import 'dart:async';
import 'dart:convert';
import 'dart:io';

/// The live channel of today's turns, once it is open.
abstract interface class TurnSocket {
  /// Each time a queue moved; done when the channel closed.
  Stream<void> get signals;

  /// Closes it.
  Future<void> close();
}

/// Opens the channel at [path] of [apiUrl]'s host with [token].
typedef OpenTurnSocket = Future<TurnSocket> Function(
  Uri apiUrl,
  String path,
  String token,
);

/// Centrifugo's JSON protocol (ADR-0015), as much of it as is needed: the
/// token names the channels, the server subscribes them itself, and a
/// message only says that something moved.
class WebTurnSocket implements TurnSocket {
  new _(this._socket) {
    _heard = _socket.listen(
      _onMessage,
      onDone: _end,
      onError: (_) => _end(),
      cancelOnError: true,
    );
  }

  /// How long to wait for the server's first answer.
  static const _patience = Duration(seconds: 10);

  /// Opens it; throws when the server does not take [token].
  static Future<TurnSocket> open(Uri apiUrl, String path, String token) async {
    final address = apiUrl.replace(
      scheme: apiUrl.scheme == 'https' ? 'wss' : 'ws',
      path: path,
    );
    final socket = await WebSocket.connect('$address').timeout(_patience);
    final mine = WebTurnSocket._(socket);
    try {
      socket.add(
        jsonEncode({
          'id': 1,
          'connect': {'token': token, 'name': 'patient-app'},
        }),
      );
      await mine._connected.future.timeout(_patience);
      return mine;
    } on Object {
      await mine.close();
      rethrow;
    }
  }

  final WebSocket _socket;
  final _signals = StreamController<void>();
  final _connected = Completer<void>();
  late final StreamSubscription<Object?> _heard;
  Timer? _silence;
  Duration? _ping;

  @override
  Stream<void> get signals => _signals.stream;

  void _onMessage(Object? message) {
    if (message is! String) return;
    _listenOn();
    for (final line in const LineSplitter().convert(message)) {
      if (line.isEmpty) continue;
      switch (jsonDecode(line)) {
        // A ping is an empty reply, and so is its answer.
        case Map<String, Object?>(isEmpty: true):
          _socket.add('{}');
        case {'error': _} when !_connected.isCompleted:
          _connected.completeError(const SocketException('refused'));
        case {'connect': final Map<String, Object?> connect}:
          if (connect['ping'] case final int seconds when seconds > 0) {
            _ping = Duration(seconds: seconds);
            _listenOn();
          }
          if (!_connected.isCompleted) _connected.complete();
        case {'push': {'pub': _}}:
          if (!_signals.isClosed) _signals.add(null);
        case {'push': {'disconnect': _}}:
          _end();
      }
    }
  }

  /// A line that says nothing for longer than its own pings is dead.
  void _listenOn() {
    _silence?.cancel();
    if (_ping case final ping?) _silence = Timer(ping + _patience, _end);
  }

  void _end() {
    _silence?.cancel();
    if (!_connected.isCompleted) {
      _connected.completeError(const SocketException('closed'));
    }
    if (!_signals.isClosed) unawaited(_signals.close());
    unawaited(_socket.close());
  }

  @override
  Future<void> close() async {
    _end();
    await _heard.cancel();
  }
}
