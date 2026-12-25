import 'dart:async';
import 'dart:isolate';
import 'dart:ui';

/// What reaches the app behind its back: a push, or a press on a notice.
typedef Behind = Map<String, String>;

/// The way from the parts that Android starts on their own to the app when it
/// is running: two of them never change the store or the queue side by side.
abstract final class OpenApp {
  static const _name = 'shifa/open-app';

  /// How long the running app may take to say that it is there. An app whose
  /// screen was swiped away leaves its name behind.
  static const Duration _greeting = Duration(milliseconds: 700);

  /// How long Android leaves such work alone at most.
  static const Duration _work = Duration(seconds: 25);

  /// This is the running app: [act] does what is handed to it.
  static void Function() listen(Future<void> Function(Behind work) act) {
    final port = ReceivePort();
    IsolateNameServer.removePortNameMapping(_name);
    IsolateNameServer.registerPortWithName(port.sendPort, _name);
    final hearing = port.listen((message) async {
      final [reply as SendPort, work as Map] = message as List;
      reply.send('here');
      try {
        await act(work.cast<String, String>());
      } finally {
        reply.send('done');
      }
    });
    return () {
      if (IsolateNameServer.lookupPortByName(_name) == port.sendPort) {
        IsolateNameServer.removePortNameMapping(_name);
      }
      unawaited(hearing.cancel());
      port.close();
    };
  }

  /// Hands [work] to the running app and waits until it is done; false when
  /// none is running and the work is still to be done here.
  static Future<bool> hand(Behind work) async {
    final app = IsolateNameServer.lookupPortByName(_name);
    if (app == null) return false;
    final port = ReceivePort();
    final replies = StreamIterator<Object?>(port);
    try {
      app.send([port.sendPort, work]);
      if (!await replies.moveNext().timeout(_greeting)) return false;
    } on TimeoutException {
      return false;
    }
    try {
      await replies.moveNext().timeout(_work);
    } on TimeoutException {
      // It has the work and goes on with it.
    } finally {
      port.close();
    }
    return true;
  }
}
