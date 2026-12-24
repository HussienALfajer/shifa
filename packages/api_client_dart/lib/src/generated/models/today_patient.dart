// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'today_patient.g.dart';

@JsonSerializable()
class TodayPatient {
  const TodayPatient({required this.displayName, required this.fileNumber});

  factory TodayPatient.fromJson(Map<String, Object?> json) =>
      _$TodayPatientFromJson(json);

  final String displayName;
  final int fileNumber;

  Map<String, Object?> toJson() => _$TodayPatientToJson(this);
}
