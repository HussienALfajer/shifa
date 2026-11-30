// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'calendar_doctor.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CalendarDoctor _$CalendarDoctorFromJson(Map<String, dynamic> json) =>
    CalendarDoctor(
      appointments: (json['appointments'] as List<dynamic>)
          .map((e) => CalendarCard.fromJson(e as Map<String, dynamic>))
          .toList(),
      blocked: (json['blocked'] as List<dynamic>)
          .map((e) => CalendarBlocked.fromJson(e as Map<String, dynamic>))
          .toList(),
      memberId: json['memberId'] as String,
      name: json['name'] as String,
      queues: (json['queues'] as List<dynamic>)
          .map((e) => CalendarQueue.fromJson(e as Map<String, dynamic>))
          .toList(),
      shifts: (json['shifts'] as List<dynamic>)
          .map((e) => CalendarShift.fromJson(e as Map<String, dynamic>))
          .toList(),
      specialty: json['specialty'] as String?,
    );

Map<String, dynamic> _$CalendarDoctorToJson(CalendarDoctor instance) =>
    <String, dynamic>{
      'appointments': instance.appointments,
      'blocked': instance.blocked,
      'memberId': instance.memberId,
      'name': instance.name,
      'queues': instance.queues,
      'shifts': instance.shifts,
      'specialty': instance.specialty,
    };
