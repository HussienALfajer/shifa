// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'diagnosis_search_request.g.dart';

@JsonSerializable()
class DiagnosisSearchRequest {
  const DiagnosisSearchRequest({
    required this.query,
    this.visitId,
    this.limit = 20,
  });

  factory DiagnosisSearchRequest.fromJson(Map<String, Object?> json) =>
      _$DiagnosisSearchRequestFromJson(json);

  final int limit;
  final String query;
  @JsonKey(includeIfNull: false)
  final String? visitId;

  Map<String, Object?> toJson() => _$DiagnosisSearchRequestToJson(this);
}
