// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'vitals_set.dart';

part 'visit_brief.g.dart';

@JsonSerializable()
class VisitBrief {
  const VisitBrief({
    required this.chiefComplaint,
    required this.diagnoses,
    required this.visitId,
    required this.vitals,
  });

  factory VisitBrief.fromJson(Map<String, Object?> json) =>
      _$VisitBriefFromJson(json);

  final String chiefComplaint;
  final List<String> diagnoses;
  final String visitId;
  @JsonKey(includeIfNull: true)
  final VitalsSet? vitals;

  Map<String, Object?> toJson() => _$VisitBriefToJson(this);
}
