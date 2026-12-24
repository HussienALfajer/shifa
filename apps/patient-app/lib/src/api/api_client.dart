import 'package:dio/dio.dart';
import 'package:patient_app/src/api/api_signals.dart';
import 'package:patient_app/src/api/app_error.dart';

/// Names this app and its version to the server, which refuses a version that
/// is too old (426).
const appVersionHeader = 'x-shifa-app';

/// The one HTTP client: the generated `ShifaApi` is built on it, so every
/// request names the version and every answer is looked at once.
Dio buildDio({
  required Uri apiUrl,
  required String version,
  required ApiSignals signals,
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
                      : _signalsOf(AppError.from(error)))
                  .forEach(signals.add);
            }
            handler.next(error);
          },
        ),
      );

List<ApiSignal> _signalsOf(AppError error) => switch (error) {
  OfflineError() => const [ServerUnreached()],
  TooOldError() => const [ServerReached(), AppTooOld()],
  SessionError(:final reason?) => [const ServerReached(), SessionOver(reason)],
  _ => const [ServerReached()],
};
