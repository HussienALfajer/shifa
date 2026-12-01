// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'update_queue_doctor_setting_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UpdateQueueDoctorSettingRequest _$UpdateQueueDoctorSettingRequestFromJson(
  Map<String, dynamic> json,
) => UpdateQueueDoctorSettingRequest(
  defaultRoomId: json['defaultRoomId'] as String?,
  expectedUpdatedAt: json['expectedUpdatedAt'] == null
      ? null
      : DateTime.parse(json['expectedUpdatedAt'] as String),
  n: (json['n'] as num).toInt(),
  walkInRule: $enumDecode(_$QueueWalkInRuleEnumMap, json['walkInRule']),
);

Map<String, dynamic> _$UpdateQueueDoctorSettingRequestToJson(
  UpdateQueueDoctorSettingRequest instance,
) => <String, dynamic>{
  'defaultRoomId': instance.defaultRoomId,
  'expectedUpdatedAt': instance.expectedUpdatedAt?.toIso8601String(),
  'n': instance.n,
  'walkInRule': instance.walkInRule,
};

const _$QueueWalkInRuleEnumMap = {
  QueueWalkInRule.everyN: 'every_n',
  QueueWalkInRule.arrival: 'arrival',
};
