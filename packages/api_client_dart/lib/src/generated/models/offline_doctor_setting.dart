// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'queue_walk_in_rule.dart';

part 'offline_doctor_setting.g.dart';

@JsonSerializable()
class OfflineDoctorSetting {
  const OfflineDoctorSetting({
    required this.defaultRoomId,
    required this.memberId,
    required this.n,
    required this.walkInRule,
  });

  factory OfflineDoctorSetting.fromJson(Map<String, Object?> json) =>
      _$OfflineDoctorSettingFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? defaultRoomId;
  final String memberId;
  final int n;
  final QueueWalkInRule walkInRule;

  Map<String, Object?> toJson() => _$OfflineDoctorSettingToJson(this);
}
