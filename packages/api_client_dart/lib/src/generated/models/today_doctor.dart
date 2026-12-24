// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'today_doctor.g.dart';

@JsonSerializable()
class TodayDoctor {
  const TodayDoctor({required this.memberId, required this.name});

  factory TodayDoctor.fromJson(Map<String, Object?> json) =>
      _$TodayDoctorFromJson(json);

  final String memberId;
  final String name;

  Map<String, Object?> toJson() => _$TodayDoctorToJson(this);
}
