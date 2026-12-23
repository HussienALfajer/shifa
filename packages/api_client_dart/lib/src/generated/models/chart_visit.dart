// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'visit_state.dart';

part 'chart_visit.g.dart';

@JsonSerializable()
class ChartVisit {
  const ChartVisit({
    required this.at,
    required this.diagnosisCount,
    required this.diagnosisLabel,
    required this.doctorMemberId,
    required this.doctorName,
    required this.fromFileNumber,
    required this.hasAddenda,
    required this.state,
    required this.visitId,
    required this.visitType,
  });

  factory ChartVisit.fromJson(Map<String, Object?> json) =>
      _$ChartVisitFromJson(json);

  final DateTime at;
  final int diagnosisCount;
  @JsonKey(includeIfNull: true)
  final String? diagnosisLabel;
  final String doctorMemberId;
  final String doctorName;
  @JsonKey(includeIfNull: true)
  final int? fromFileNumber;
  final bool hasAddenda;
  final VisitState state;
  final String visitId;
  final String visitType;

  Map<String, Object?> toJson() => _$ChartVisitToJson(this);
}
