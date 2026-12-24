import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';

/// What went wrong with a request, as far as a screen needs to know. Holds no
/// address, body or name: it may be written in a log.
@immutable
sealed class AppError implements Exception {
  const new();

  /// The error behind anything a request threw.
  factory from(Object error) => switch (error) {
    AppError() => error,
    DioException() => _fromDio(error),
    _ => const ServerError(),
  };

  /// Only the kind: an error may end up in a log, and the server's words do
  /// not.
  @override
  String toString() => switch (this) {
    OfflineError() => 'OfflineError',
    TooOldError() => 'TooOldError',
    SessionError() => 'SessionError',
    RefusedError(:final code) => 'RefusedError($code)',
    TooManyError() => 'TooManyError',
    ServerError(:final supportCode) => 'ServerError($supportCode)',
  };
}

/// No connection: what is kept on the phone is shown.
final class OfflineError extends AppError {
  /// No connection; [unsent] when the request never left the phone.
  const new({this.unsent = false});

  /// Whether the server cannot have received the request. When false its
  /// answer may have been lost: what was asked may have happened.
  final bool unsent;
}

/// This version is older than the oldest one the server answers (426).
final class TooOldError extends AppError {
  /// The app is too old.
  const new();
}

/// The session is over, or there was none (401).
final class SessionError extends AppError {
  /// Over for [reason], or null when the server gave none we know.
  const new([this.reason]);

  /// Why it ended.
  final SessionEnd? reason;
}

/// Why a session ended: the screen says which.
enum SessionEnd {
  /// Not used for a long time (`session_expired`).
  expired,

  /// Ended from another phone, or the account is closed (`session_ended`).
  ended,
}

/// The server says no with a code the screen has words for, such as
/// `slot_taken`.
final class RefusedError extends AppError {
  /// Refused with [code].
  const new({required this.code, required this.status, this.body = const {}});

  /// The server's error code; stable (ADR-0013).
  final String code;

  /// The HTTP status.
  final int status;

  /// The rest of the error: `opensAt`, `left`.
  final Map<String, Object?> body;
}

/// Too many tries (429).
final class TooManyError extends AppError {
  /// Wait [retryAfter], when the server said how long.
  const new([this.retryAfter]);

  /// How long to wait.
  final Duration? retryAfter;
}

/// The server failed, or answered what this app does not understand.
final class ServerError extends AppError {
  /// Failed; [supportCode] finds the request in our logs.
  const new([this.supportCode]);

  /// «7F3A-21»: what the patient reads to support.
  final String? supportCode;
}

/// The header every answer of ours carries.
const requestIdHeader = 'x-request-id';

AppError _fromDio(DioException error) {
  final response = error.response;
  if (response == null) {
    return switch (error.type) {
      DioExceptionType.connectionError ||
      DioExceptionType.connectionTimeout => const OfflineError(unsent: true),
      DioExceptionType.sendTimeout ||
      DioExceptionType.receiveTimeout => const OfflineError(),
      _ => const ServerError(),
    };
  }
  final status = response.statusCode ?? 0;
  final body = _errorOf(response.data);
  final code = body['code'];
  if (status == 426) return const TooOldError();
  if (status == 401) {
    return SessionError(switch (code) {
      'session_expired' => SessionEnd.expired,
      'session_ended' => SessionEnd.ended,
      _ => null,
    });
  }
  if (status == 429) {
    final seconds = int.tryParse(response.headers.value('retry-after') ?? '');
    return TooManyError(seconds == null ? null : Duration(seconds: seconds));
  }
  if (status >= 400 && status < 500 && code is String) {
    return RefusedError(code: code, status: status, body: body);
  }
  return ServerError(supportCodeOf(response.headers.value(requestIdHeader)));
}

/// The `error` of our envelope, or nothing when the answer is not ours (a
/// proxy's page).
Map<String, Object?> _errorOf(Object? data) => switch (data) {
  {'error': final Map<String, Object?> error} => error,
  _ => const {},
};

/// The first six letters of a request id, in two groups that can be read out
/// on the phone. Null when there are not six.
String? supportCodeOf(String? requestId) {
  final letters = (requestId ?? '').replaceAll(RegExp('[^0-9A-Za-z]'), '');
  if (letters.length < 6) return null;
  final code = letters.toUpperCase();
  return '${code.substring(0, 4)}-${code.substring(4, 6)}';
}
