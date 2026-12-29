// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'tooth_diagnosis_kind.dart';

part 'tooth_diagnosis_values.g.dart';

@JsonSerializable()
class ToothDiagnosisValues {
  const ToothDiagnosisValues({
    required this.code,
    required this.kind,
    required this.listVersion,
    required this.text,
  });

  factory ToothDiagnosisValues.fromJson(Map<String, Object?> json) =>
      _$ToothDiagnosisValuesFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? code;
  final ToothDiagnosisKind kind;
  @JsonKey(includeIfNull: true)
  final String? listVersion;
  final String text;

  Map<String, Object?> toJson() => _$ToothDiagnosisValuesToJson(this);
}
