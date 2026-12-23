// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'certainty.dart';
import 'diagnosis_kind.dart';
import 'diagnosis_list_item.dart';
import 'diagnosis_status.dart';
import 'laterality.dart';

part 'diagnosis.g.dart';

@JsonSerializable()
class Diagnosis {
  const Diagnosis({
    required this.certainty,
    required this.id,
    required this.kind,
    required this.laterality,
    required this.list,
    required this.status,
    required this.text,
    required this.version,
  });

  factory Diagnosis.fromJson(Map<String, Object?> json) =>
      _$DiagnosisFromJson(json);

  final Certainty certainty;
  final String id;
  final DiagnosisKind kind;
  @JsonKey(includeIfNull: true)
  final Laterality? laterality;
  @JsonKey(includeIfNull: true)
  final DiagnosisListItem? list;
  final DiagnosisStatus status;
  @JsonKey(includeIfNull: true)
  final String? text;
  final int version;

  Map<String, Object?> toJson() => _$DiagnosisToJson(this);
}
