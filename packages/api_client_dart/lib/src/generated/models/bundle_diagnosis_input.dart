// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'certainty.dart';
import 'diagnosis_kind.dart';
import 'laterality.dart';

part 'bundle_diagnosis_input.g.dart';

@JsonSerializable()
class BundleDiagnosisInput {
  const BundleDiagnosisInput({
    required this.certainty,
    required this.code,
    required this.kind,
    required this.laterality,
    required this.listVersion,
    required this.text,
  });

  factory BundleDiagnosisInput.fromJson(Map<String, Object?> json) =>
      _$BundleDiagnosisInputFromJson(json);

  final Certainty certainty;
  @JsonKey(includeIfNull: true)
  final String? code;
  final DiagnosisKind kind;
  @JsonKey(includeIfNull: true)
  final Laterality? laterality;
  @JsonKey(includeIfNull: true)
  final String? listVersion;
  @JsonKey(includeIfNull: true)
  final String? text;

  Map<String, Object?> toJson() => _$BundleDiagnosisInputToJson(this);
}
