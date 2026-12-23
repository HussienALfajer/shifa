// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'vital_recorder.g.dart';

@JsonSerializable()
class VitalRecorder {
  const VitalRecorder({required this.memberId, required this.name});

  factory VitalRecorder.fromJson(Map<String, Object?> json) =>
      _$VitalRecorderFromJson(json);

  final String memberId;
  final String name;

  Map<String, Object?> toJson() => _$VitalRecorderToJson(this);
}
