// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'needs_moving_doctor_count.g.dart';

@JsonSerializable()
class NeedsMovingDoctorCount {
  const NeedsMovingDoctorCount({
    required this.count,
    required this.memberId,
    required this.name,
  });

  factory NeedsMovingDoctorCount.fromJson(Map<String, Object?> json) =>
      _$NeedsMovingDoctorCountFromJson(json);

  final int count;
  final String memberId;
  final String name;

  Map<String, Object?> toJson() => _$NeedsMovingDoctorCountToJson(this);
}
