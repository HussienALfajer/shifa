import 'package:flutter/foundation.dart';

/// Keeps the words of errors nobody caught out of the phone's log: the store
/// writes what it was asked to keep into its own. Only the kind is said; a
/// debug build, whose data is made up, says everything.
void quietErrors() {
  if (kDebugMode) return;
  FlutterError.onError = (details) => _say(details.exception);
  PlatformDispatcher.instance.onError = (error, _) {
    _say(error);
    return true;
  };
}

void _say(Object error) => debugPrint('shifa: ${error.runtimeType}');
