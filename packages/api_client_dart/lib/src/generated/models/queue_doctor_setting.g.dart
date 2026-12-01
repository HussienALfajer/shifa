// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_doctor_setting.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueDoctorSetting _$QueueDoctorSettingFromJson(Map<String, dynamic> json) =>
    QueueDoctorSetting(
      defaultRoomId: json['defaultRoomId'] as String?,
      memberId: json['memberId'] as String,
      modesSummary: QueueModesSummary.fromJson(
        json['modesSummary'] as Map<String, dynamic>,
      ),
      n: (json['n'] as num).toInt(),
      name: json['name'] as String,
      pending: json['pending'] == null
          ? null
          : QueuePendingRule.fromJson(json['pending'] as Map<String, dynamic>),
      walkInRule: $enumDecode(_$QueueWalkInRuleEnumMap, json['walkInRule']),
    );

Map<String, dynamic> _$QueueDoctorSettingToJson(QueueDoctorSetting instance) =>
    <String, dynamic>{
      'defaultRoomId': instance.defaultRoomId,
      'memberId': instance.memberId,
      'modesSummary': instance.modesSummary,
      'n': instance.n,
      'name': instance.name,
      'pending': instance.pending,
      'walkInRule': instance.walkInRule,
    };

const _$QueueWalkInRuleEnumMap = {
  QueueWalkInRule.everyN: 'every_n',
  QueueWalkInRule.arrival: 'arrival',
};
