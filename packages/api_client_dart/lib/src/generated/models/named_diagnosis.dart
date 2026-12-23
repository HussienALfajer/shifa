// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'diagnosis_kind.dart';
import 'diagnosis_list_item.dart';

part 'named_diagnosis.g.dart';

@JsonSerializable()
class NamedDiagnosis {
  const NamedDiagnosis({
    required this.kind,
    required this.list,
    required this.text,
  });

  factory NamedDiagnosis.fromJson(Map<String, Object?> json) =>
      _$NamedDiagnosisFromJson(json);

  final DiagnosisKind kind;
  @JsonKey(includeIfNull: true)
  final DiagnosisListItem? list;
  @JsonKey(includeIfNull: true)
  final String? text;

  Map<String, Object?> toJson() => _$NamedDiagnosisToJson(this);
}
