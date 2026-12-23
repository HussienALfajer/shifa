// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'certainty.dart';
import 'diagnosis_status.dart';
import 'laterality.dart';

part 'change_diagnosis_request.g.dart';

@JsonSerializable()
class ChangeDiagnosisRequest {
  const ChangeDiagnosisRequest({
    required this.expectVersion,
    this.certainty,
    this.laterality,
    this.status,
  });

  factory ChangeDiagnosisRequest.fromJson(Map<String, Object?> json) =>
      _$ChangeDiagnosisRequestFromJson(json);

  @JsonKey(includeIfNull: false)
  final Certainty? certainty;
  final int expectVersion;
  @JsonKey(includeIfNull: false)
  final Laterality? laterality;
  @JsonKey(includeIfNull: false)
  final DiagnosisStatus? status;

  Map<String, Object?> toJson() => _$ChangeDiagnosisRequestToJson(this);
}
