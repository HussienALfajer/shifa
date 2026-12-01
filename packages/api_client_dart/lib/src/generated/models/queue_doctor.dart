// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'queue_doctor.g.dart';

@JsonSerializable()
class QueueDoctor {
  const QueueDoctor({required this.memberId, required this.name});

  factory QueueDoctor.fromJson(Map<String, Object?> json) =>
      _$QueueDoctorFromJson(json);

  final String memberId;
  final String name;

  Map<String, Object?> toJson() => _$QueueDoctorToJson(this);
}
