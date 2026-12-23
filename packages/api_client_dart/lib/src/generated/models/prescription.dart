// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'clinical_action.dart';
import 'prescription_line.dart';
import 'replaced_document.dart';
import 'safety_summary.dart';

part 'prescription.g.dart';

@JsonSerializable()
class Prescription {
  const Prescription({
    required this.advice,
    required this.allowed,
    required this.id,
    required this.lines,
    required this.replaces,
    required this.safety,
    required this.updatedAt,
    required this.version,
    required this.visitId,
  });

  factory Prescription.fromJson(Map<String, Object?> json) =>
      _$PrescriptionFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? advice;
  final List<ClinicalAction> allowed;
  final String id;
  final List<PrescriptionLine> lines;
  @JsonKey(includeIfNull: true)
  final ReplacedDocument? replaces;
  final SafetySummary safety;
  final DateTime updatedAt;
  final int version;
  final String visitId;

  Map<String, Object?> toJson() => _$PrescriptionToJson(this);
}
