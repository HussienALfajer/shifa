// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'certainty.dart';
import 'diagnosis_kind.dart';
import 'laterality.dart';

part 'add_diagnosis_request.g.dart';

@JsonSerializable()
class AddDiagnosisRequest {
  const AddDiagnosisRequest({
    required this.certainty,
    required this.commandId,
    required this.deviceTime,
    required this.kind,
    required this.laterality,
    this.code,
    this.listVersion,
    this.text,
  });

  factory AddDiagnosisRequest.fromJson(Map<String, Object?> json) =>
      _$AddDiagnosisRequestFromJson(json);

  final Certainty certainty;
  @JsonKey(includeIfNull: false)
  final String? code;
  final String commandId;
  final DateTime deviceTime;
  final DiagnosisKind kind;
  @JsonKey(includeIfNull: true)
  final Laterality? laterality;
  @JsonKey(includeIfNull: false)
  final String? listVersion;
  @JsonKey(includeIfNull: false)
  final String? text;

  Map<String, Object?> toJson() => _$AddDiagnosisRequestToJson(this);
}
