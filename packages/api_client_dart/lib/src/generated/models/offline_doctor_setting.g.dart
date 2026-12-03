// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offline_doctor_setting.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OfflineDoctorSetting _$OfflineDoctorSettingFromJson(
  Map<String, dynamic> json,
) => OfflineDoctorSetting(
  defaultRoomId: json['defaultRoomId'] as String?,
  memberId: json['memberId'] as String,
  n: (json['n'] as num).toInt(),
  walkInRule: $enumDecode(_$QueueWalkInRuleEnumMap, json['walkInRule']),
);

Map<String, dynamic> _$OfflineDoctorSettingToJson(
  OfflineDoctorSetting instance,
) => <String, dynamic>{
  'defaultRoomId': instance.defaultRoomId,
  'memberId': instance.memberId,
  'n': instance.n,
  'walkInRule': instance.walkInRule,
};

const _$QueueWalkInRuleEnumMap = {
  QueueWalkInRule.everyN: 'every_n',
  QueueWalkInRule.arrival: 'arrival',
};
