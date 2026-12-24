import 'package:dio/dio.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/data/config/app_config.dart';

/// Asks the server for [AppConfig]. By hand until A-11b-04 adds the route to
/// the contract and the generated client.
class AppConfigService {
  /// Asks through [_dio] on behalf of [_version].
  const new(this._dio, this._version);

  final Dio _dio;
  final String _version;

  /// The server's answer; null when it has none for us (a server older than
  /// the route). Throws [AppError] otherwise.
  Future<AppConfig?> fetch() async {
    try {
      final response = await _dio.get<Object?>(
        '/public/app-config',
        queryParameters: {'platform': 'android', 'version': _version},
      );
      return switch (response.data) {
        final Map<String, Object?> json => AppConfig.fromJson(json),
        _ => null,
      };
    } on DioException catch (error) {
      if (error.response?.statusCode == 404) return null;
      throw AppError.from(error);
    }
  }
}
