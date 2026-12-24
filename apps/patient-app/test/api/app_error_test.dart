// What a failed request means to a screen, and that no detail of it leaks.
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/api/app_error.dart';

DioException answered(
  int status, {
  Object? data,
  Map<String, List<String>> headers = const {},
}) {
  final request = RequestOptions(path: '/patient/x');
  return DioException.badResponse(
    statusCode: status,
    requestOptions: request,
    response: Response(
      requestOptions: request,
      statusCode: status,
      data: data,
      headers: Headers.fromMap(headers),
    ),
  );
}

Map<String, Object?> envelope(String code, [Map<String, Object?>? more]) => {
  'error': {'code': code, 'message': 'سرّي', ...?more},
};

void main() {
  test('no answer is no connection', () {
    for (final type in [
      DioExceptionType.connectionError,
      DioExceptionType.connectionTimeout,
      DioExceptionType.sendTimeout,
      DioExceptionType.receiveTimeout,
    ]) {
      final error = DioException(
        type: type,
        requestOptions: RequestOptions(path: '/x'),
      );
      expect(
        AppError.from(error),
        isA<OfflineError>().having(
          (e) => e.unsent,
          'unsent',
          type == DioExceptionType.connectionError ||
              type == DioExceptionType.connectionTimeout,
        ),
        reason: '$type',
      );
    }
  });

  test('a certificate that is not ours is an error, not «no connection»', () {
    final error = DioException.badCertificate(
      requestOptions: RequestOptions(path: '/x'),
    );
    expect(AppError.from(error), isA<ServerError>());
  });

  test('426 is a version too old', () {
    expect(AppError.from(answered(426)), isA<TooOldError>());
  });

  test('401 says why the session ended only with a code of ours', () {
    SessionEnd? reason(Object? data) =>
        (AppError.from(answered(401, data: data)) as SessionError).reason;
    expect(reason(envelope('session_expired')), SessionEnd.expired);
    expect(reason(envelope('session_ended')), SessionEnd.ended);
    expect(reason(envelope('unauthorized')), isNull);
    expect(reason('<html>'), isNull);
  });

  test('429 carries the wait', () {
    final error = answered(
      429,
      headers: {
        'retry-after': ['60'],
      },
    );
    expect(
      (AppError.from(error) as TooManyError).retryAfter,
      const Duration(minutes: 1),
    );
    expect((AppError.from(answered(429)) as TooManyError).retryAfter, isNull);
  });

  test('a refusal carries the code and what the screen needs', () {
    final error = AppError.from(
      answered(409, data: envelope('too_early', {'opensAt': 'x'})),
    );
    expect(
      error,
      isA<RefusedError>()
          .having((e) => e.code, 'code', 'too_early')
          .having((e) => e.status, 'status', 409)
          .having((e) => e.body['opensAt'], 'opensAt', 'x'),
    );
  });

  test('a server error carries the number for support', () {
    final error = answered(
      500,
      headers: {
        requestIdHeader: ['7f3a21c0-aaaa'],
      },
    );
    expect((AppError.from(error) as ServerError).supportCode, '7F3A-21');
    expect(AppError.from(StateError('x')), isA<ServerError>());
  });

  test('a support number needs six letters', () {
    expect(supportCodeOf(null), isNull);
    expect(supportCodeOf('7f-3a'), isNull);
    expect(supportCodeOf('7f-3a-21'), '7F3A-21');
  });

  test('written in a log, an error holds nothing the server said', () {
    final error = AppError.from(
      answered(409, data: envelope('x', {'name': 'سرّي'})),
    );
    expect('$error', 'RefusedError(x)');
  });
}
