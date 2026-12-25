// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'sex.dart';

part 'compared_chart.g.dart';

@JsonSerializable()
class ComparedChart {
  const ComparedChart({
    required this.birthDate,
    required this.birthDateEstimated,
    required this.fileNumber,
    required this.lastVisitAt,
    required this.name,
    required this.noShows,
    required this.patientId,
    required this.phone,
    required this.sex,
  });

  factory ComparedChart.fromJson(Map<String, Object?> json) =>
      _$ComparedChartFromJson(json);

  final String birthDate;
  final bool birthDateEstimated;
  final int fileNumber;
  @JsonKey(includeIfNull: true)
  final DateTime? lastVisitAt;
  @JsonKey(includeIfNull: true)
  final String? name;
  final int noShows;
  final String patientId;
  @JsonKey(includeIfNull: true)
  final String? phone;
  final Sex sex;

  Map<String, Object?> toJson() => _$ComparedChartToJson(this);
}
