// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'vital_mark.dart';

part 'vital_marks.g.dart';

@JsonSerializable()
class VitalMarks {
  const VitalMarks({
    required this.bmi,
    required this.diastolic,
    required this.pulse,
    required this.spo2,
    required this.systolic,
    required this.temperature,
  });

  factory VitalMarks.fromJson(Map<String, Object?> json) =>
      _$VitalMarksFromJson(json);

  @JsonKey(includeIfNull: true)
  final VitalMark? bmi;
  @JsonKey(includeIfNull: true)
  final VitalMark? diastolic;
  @JsonKey(includeIfNull: true)
  final VitalMark? pulse;
  @JsonKey(includeIfNull: true)
  final VitalMark? spo2;
  @JsonKey(includeIfNull: true)
  final VitalMark? systolic;
  @JsonKey(includeIfNull: true)
  final VitalMark? temperature;

  Map<String, Object?> toJson() => _$VitalMarksToJson(this);
}
