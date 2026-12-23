// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'timeline_doctor.g.dart';

@JsonSerializable()
class TimelineDoctor {
  const TimelineDoctor({required this.memberId, required this.name});

  factory TimelineDoctor.fromJson(Map<String, Object?> json) =>
      _$TimelineDoctorFromJson(json);

  final String memberId;
  final String name;

  Map<String, Object?> toJson() => _$TimelineDoctorToJson(this);
}
