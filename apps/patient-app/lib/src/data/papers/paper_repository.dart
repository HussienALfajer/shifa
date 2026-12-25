import 'dart:convert';
import 'dart:typed_data';

import 'package:api_client_dart/api_client_dart.dart' as api;
import 'package:crypto/crypto.dart';
import 'package:dio/dio.dart';
import 'package:patient_app/src/api/answers.dart';
import 'package:patient_app/src/api/app_error.dart';

/// Whether [bytes] are exactly those the hash [sha256Hex] was made of.
bool isWhole(Uint8List bytes, String sha256Hex) =>
    sha256.convert(bytes).toString() == sha256Hex;

/// The papers clinics released.
class PaperRepository {
  /// Asks [_api]; files come by [_dio], which gives their exact bytes.
  const new(this._api, this._dio);

  final api.CoreClient _api;
  final Dio _dio;

  /// A page of everybody's papers, newest first.
  Future<api.PaperList> page(String? cursor) =>
      answerOf(_api.patientPapers(cursor: cursor));

  /// One paper. Refused with `withdrawn` when its clinic took it back.
  Future<api.PaperDetail> paper(String id) =>
      answerOf(_api.patientPaper(id: id));

  /// The bytes of a paper's file, unchecked. Refused with `copy_pending`
  /// while the clinic's server still makes them.
  Future<Uint8List> file(String id) => answerOf(_file(id));

  Future<Uint8List> _file(String id) async {
    try {
      final answer = await _dio.get<List<int>>(
        '/patient/papers/${Uri.encodeComponent(id)}/file',
        options: Options(
          responseType: ResponseType.bytes,
          // A photo on a slow network takes longer than words do.
          receiveTimeout: const Duration(minutes: 2),
        ),
      );
      return Uint8List.fromList(answer.data!);
    } on DioException catch (error) {
      // A refusal arrives as bytes too, and says its code inside them.
      if (error.response?.data case final List<int> bytes) {
        error.response!.data = _words(bytes);
      }
      throw AppError.from(error);
    }
  }

  static Object? _words(List<int> bytes) {
    try {
      return jsonDecode(utf8.decode(bytes));
    } on FormatException {
      return null;
    }
  }
}
