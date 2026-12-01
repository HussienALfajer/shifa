// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'queue_walk_in_rule.dart';

part 'update_queue_doctor_setting_request.g.dart';

@JsonSerializable()
class UpdateQueueDoctorSettingRequest {
  const UpdateQueueDoctorSettingRequest({
    required this.defaultRoomId,
    required this.expectedUpdatedAt,
    required this.n,
    required this.walkInRule,
  });

  factory UpdateQueueDoctorSettingRequest.fromJson(Map<String, Object?> json) =>
      _$UpdateQueueDoctorSettingRequestFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? defaultRoomId;
  @JsonKey(includeIfNull: true)
  final DateTime? expectedUpdatedAt;
  final int n;
  final QueueWalkInRule walkInRule;

  Map<String, Object?> toJson() =>
      _$UpdateQueueDoctorSettingRequestToJson(this);
}
