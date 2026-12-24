// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'sex.dart';

part 'phone_claim_chart.g.dart';

@JsonSerializable()
class PhoneClaimChart {
  const PhoneClaimChart({
    required this.birthDate,
    required this.birthDateEstimated,
    required this.fileNumber,
    required this.name,
    required this.patientId,
    required this.sex,
  });

  factory PhoneClaimChart.fromJson(Map<String, Object?> json) =>
      _$PhoneClaimChartFromJson(json);

  final String birthDate;
  final bool birthDateEstimated;
  final int fileNumber;
  final String name;
  final String patientId;
  final Sex sex;

  Map<String, Object?> toJson() => _$PhoneClaimChartToJson(this);
}
