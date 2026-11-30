// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'schedule_doctor_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ScheduleDoctorList _$ScheduleDoctorListFromJson(Map<String, dynamic> json) =>
    ScheduleDoctorList(
      doctors: (json['doctors'] as List<dynamic>)
          .map((e) => ScheduleDoctor.fromJson(e as Map<String, dynamic>))
          .toList(),
      timeZone: json['timeZone'] as String,
    );

Map<String, dynamic> _$ScheduleDoctorListToJson(ScheduleDoctorList instance) =>
    <String, dynamic>{
      'doctors': instance.doctors,
      'timeZone': instance.timeZone,
    };
