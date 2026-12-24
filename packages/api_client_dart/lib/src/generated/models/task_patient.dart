// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'task_patient.g.dart';

@JsonSerializable()
class TaskPatient {
  const TaskPatient({required this.id, required this.name});

  factory TaskPatient.fromJson(Map<String, Object?> json) =>
      _$TaskPatientFromJson(json);

  final String id;
  @JsonKey(includeIfNull: true)
  final String? name;

  Map<String, Object?> toJson() => _$TaskPatientToJson(this);
}
