// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'diagnosis_match_field.dart';

part 'diagnosis_match.g.dart';

@JsonSerializable()
class DiagnosisMatch {
  const DiagnosisMatch({
    required this.end,
    required this.field,
    required this.start,
  });

  factory DiagnosisMatch.fromJson(Map<String, Object?> json) =>
      _$DiagnosisMatchFromJson(json);

  final int end;
  final DiagnosisMatchField field;
  final int start;

  Map<String, Object?> toJson() => _$DiagnosisMatchToJson(this);
}
