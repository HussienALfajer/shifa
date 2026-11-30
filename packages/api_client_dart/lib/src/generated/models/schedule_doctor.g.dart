// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'schedule_doctor.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ScheduleDoctor _$ScheduleDoctorFromJson(Map<String, dynamic> json) =>
    ScheduleDoctor(
      days: (json['days'] as num).toInt(),
      memberId: json['memberId'] as String,
      name: json['name'] as String,
      pendingFrom: json['pendingFrom'] as String?,
      status: $enumDecode(_$ScheduleStatusEnumMap, json['status']),
      weeklyMinutes: (json['weeklyMinutes'] as num).toInt(),
    );

Map<String, dynamic> _$ScheduleDoctorToJson(ScheduleDoctor instance) =>
    <String, dynamic>{
      'days': instance.days,
      'memberId': instance.memberId,
      'name': instance.name,
      'pendingFrom': instance.pendingFrom,
      'status': instance.status,
      'weeklyMinutes': instance.weeklyMinutes,
    };

const _$ScheduleStatusEnumMap = {
  ScheduleStatus.unset: 'unset',
  ScheduleStatus.valueSet: 'set',
  ScheduleStatus.scheduled: 'scheduled',
};
