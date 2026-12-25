// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'my_appointment_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MyAppointmentList _$MyAppointmentListFromJson(Map<String, dynamic> json) =>
    MyAppointmentList(
      failed: (json['failed'] as List<dynamic>)
          .map((e) => FailedClinic.fromJson(e as Map<String, dynamic>))
          .toList(),
      nextCursor: json['nextCursor'] as String?,
      past: (json['past'] as List<dynamic>)
          .map((e) => MyAppointment.fromJson(e as Map<String, dynamic>))
          .toList(),
      upcoming: (json['upcoming'] as List<dynamic>)
          .map((e) => MyAppointment.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$MyAppointmentListToJson(MyAppointmentList instance) =>
    <String, dynamic>{
      'failed': instance.failed,
      'nextCursor': instance.nextCursor,
      'past': instance.past,
      'upcoming': instance.upcoming,
    };
