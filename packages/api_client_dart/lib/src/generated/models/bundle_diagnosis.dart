// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'certainty.dart';
import 'diagnosis_kind.dart';
import 'diagnosis_list_item.dart';
import 'laterality.dart';

part 'bundle_diagnosis.g.dart';

@JsonSerializable()
class BundleDiagnosis {
  const BundleDiagnosis({
    required this.certainty,
    required this.id,
    required this.kind,
    required this.laterality,
    required this.list,
    required this.text,
  });

  factory BundleDiagnosis.fromJson(Map<String, Object?> json) =>
      _$BundleDiagnosisFromJson(json);

  final Certainty certainty;
  final String id;
  final DiagnosisKind kind;
  @JsonKey(includeIfNull: true)
  final Laterality? laterality;
  @JsonKey(includeIfNull: true)
  final DiagnosisListItem? list;
  @JsonKey(includeIfNull: true)
  final String? text;

  Map<String, Object?> toJson() => _$BundleDiagnosisToJson(this);
}
