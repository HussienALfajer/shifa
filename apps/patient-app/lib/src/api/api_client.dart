import 'dart:async';

import 'package:dio/dio.dart';
import 'package:patient_app/src/api/api_credentials.dart';
import 'package:patient_app/src/api/api_signals.dart';
import 'package:patient_app/src/api/app_error.dart';

/// Names this app and its version to the server, which refuses a version that
/// is too old (426).
const appVersionHeader = 'x-shifa-app';

/// This installation's own secret: a proof or a held time belongs to it.
const deviceHeader = 'x-shifa-device';

/// The account's session: `Patient <token>`.
const authorizationHeader = 'authorization';

/// `1` on what the app asks while nobody touches it. The server counts it as
/// no use of the account, which would refuse whoever asked for it (ADR-0069).
const ownWorkHeader = 'x-shifa-own-work';

/// Does [work] in the app's own name: nobody asked for it.
R byItself<R>(R Function() work) =>
    runZoned(work, zoneValues: {ownWorkHeader: '1'});

/// The one HTTP client: the generated `ShifaApi` is built on it, so every
/// request names the version and every answer is looked at once.
Dio buildDio({
  required Uri apiUrl,
  required String version,
  required ApiSignals signals,
  required ApiCredentials credentials,
}) =>
    Dio(
        BaseOptions(
          baseUrl: apiUrl.toString(),
          // Long enough for a weak mobile network, short enough to say so.
          connectTimeout: const Duration(seconds: 10),
          sendTimeout: const Duration(seconds: 20),
          receiveTimeout: const Duration(seconds: 20),
          headers: {appVersionHeader: 'android/$version'},
        ),
      )
      ..interceptors.add(
        InterceptorsWrapper(
          onRequest: (options, handler) {
            // What anyone may read is asked for without saying who asks.
            if (_isPersonal(options.path)) {
              if (credentials.device case final device?) {
                options.headers[deviceHeader] = device;
              }
              if (credentials.authorization case final authorization?) {
                // Unless it is asked for a session that was left.
                options.headers[authorizationHeader] ??= authorization;
              }
              if (Zone.current[ownWorkHeader] case final String own) {
                options.headers[ownWorkHeader] = own;
              }
            }
            handler.next(options);
          },
          onResponse: (response, handler) {
            signals.add(const ServerReached());
            handler.next(response);
          },
          onError: (error, handler) {
            if (error.type != DioExceptionType.cancel) {
              // Nothing answered: also a network that asks for a sign-in
              // page and breaks the secure line. That is no connection.
              (error.response == null
                      ? const [ServerUnreached()]
                      : _signalsOf(error, credentials))
                  .forEach(signals.add);
            }
            handler.next(error);
          },
        ),
      );

/// The account's own routes, and holding a time, which is the phone's.
bool _isPersonal(String path) =>
    path.startsWith('/patient/') || path.startsWith('/public/holds');

List<ApiSignal> _signalsOf(DioException error, ApiCredentials credentials) {
  final asked = error.requestOptions.headers[authorizationHeader];
  return switch (AppError.from(error)) {
    OfflineError() => const [ServerUnreached()],
    TooOldError() => const [ServerReached(), AppTooOld()],
    // A late answer to an account that has left says nothing about the one
    // that is open now.
    SessionError(:final reason?) when asked == credentials.authorization => [
      const ServerReached(),
      SessionOver(reason),
    ],
    // Its last day is over. Asked about another account, by its old number,
    // it says nothing about this one.
    RefusedError(code: 'account_erased')
        when asked == credentials.authorization &&
            !error.requestOptions.path.contains('recover') =>
      const [ServerReached(), SessionOver(SessionEnd.ended)],
    RefusedError(code: 'being_deleted') => const [
      ServerReached(),
      AccountLeaving(),
    ],
    _ => const [ServerReached()],
  };
}
