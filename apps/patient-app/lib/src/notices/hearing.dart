import 'dart:async';

import 'package:flutter_riverpod/misc.dart' show ProviderListenable;
import 'package:patient_app/src/api/push.dart';
import 'package:patient_app/src/app/this_phone.dart';
import 'package:patient_app/src/notices/behind.dart';
import 'package:patient_app/src/notices/notice_ways.dart';
import 'package:patient_app/src/notices/notices.dart';
import 'package:patient_app/src/notices/open_app.dart';

/// What the open app hears of its notifications.
class Hearing {
  /// Reads with [_read] and opens an address with [_open], from now until
  /// [stop]. What comes before the app is [_ready] waits for it; false when
  /// it cannot be used as it is.
  new(this._read, this._open, this._ready) {
    final push = _read(pushServiceProvider);
    final tray = _read(noticeTrayProvider)
      ..listen((about) => _open(wayOfPush(about)));
    _ends = [
      push.arrived.listen((push) async {
        if (await _ready()) {
          await _read(noticesProvider).received(push, drawn: false);
        }
      }),
      push.opened.listen((push) => _open(wayOfPush(push))),
    ];
    _left = OpenApp.listen((work) async {
      if (await _ready()) await doBehind(_read, work);
    });
    unawaited(_started(Future.wait([push.startedBy(), tray.startedBy()])));
  }

  final T Function<T>(ProviderListenable<T> provider) _read;
  final void Function(String way) _open;
  final Future<bool> Function() _ready;
  late final List<StreamSubscription<Push>> _ends;
  late final void Function() _left;

  Future<void> _started(Future<List<Push?>> by) async {
    final push = (await by).nonNulls.firstOrNull;
    if (push != null) _open(wayOfPush(push));
  }

  /// The app closes.
  void stop() {
    _left();
    for (final end in _ends) {
      unawaited(end.cancel());
    }
  }
}
