import 'dart:convert';
import 'dart:typed_data';

import 'package:api_client_dart/api_client_dart.dart' as api;
import 'package:crypto/crypto.dart';
import 'package:dio/dio.dart';
import 'package:patient_app/src/api/answers.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/data/papers/paper.dart';
import 'package:patient_app/src/data/store/patient_store.dart';

/// Whether [bytes] are exactly those the hash [sha256Hex] was made of.
bool isWhole(Uint8List bytes, String sha256Hex) =>
    sha256.convert(bytes).toString() == sha256Hex;

/// A page of the list. Its rows are plain JSON: one of a kind that came after
/// this version is still a row.
typedef PaperPage = ({
  List<Json> items,
  String? next,
  List<String> closed,
  List<String> unavailable,
});

/// The papers clinics released.
class PaperRepository {
  /// Asks [_api]; files come by [_dio], which gives their exact bytes.
  const new(this._api, this._dio);

  final api.CoreClient _api;
  final Dio _dio;

  /// A page of everybody's papers, newest first.
  Future<PaperPage> page(String? cursor) => answerOf(_page(cursor));

  Future<PaperPage> _page(String? cursor) async {
    // By hand: the generated client reads the kinds strictly, and one new
    // kind would cost the patient the whole list.
    final answer = await _dio.get<Json>(
      '/patient/papers',
      queryParameters: {'cursor': ?cursor},
    );
    final json = answer.data!;
    return (
      items: [
        for (final row in (json['items']! as List).cast<Json>()) _readable(row),
      ],
      next: json['nextCursor'] as String?,
      closed: (json['closed']! as List).cast<String>(),
      unavailable: (json['unavailable']! as List).cast<String>(),
    );
  }

  /// What cannot be read fails the page here, not a screen later.
  static Json _readable(Json row) {
    Paper.ofJson(row);
    return row;
  }

  /// One paper, as the server sent it: by hand too, for the kinds the
  /// generated client does not name. Refused with `withdrawn` when its clinic
  /// took it back.
  Future<Json> paper(String id) => answerOf(_paper(id));

  Future<Json> _paper(String id) async {
    final answer = await _dio.get<Json>(
      '/patient/papers/${Uri.encodeComponent(id)}',
    );
    return answer.data!;
  }

  /// Answers treatments of the plan [id]. The same `commandId` again is the
  /// same answer: it is counted once.
  Future<api.PaperAnswered> answer(String id, api.AnswerPaperRequest answer) =>
      answerOf(_api.patientPaperAnswer(id: id, body: answer));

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
