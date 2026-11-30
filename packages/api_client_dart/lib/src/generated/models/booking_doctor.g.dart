// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'booking_doctor.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BookingDoctor _$BookingDoctorFromJson(Map<String, dynamic> json) =>
    BookingDoctor(
      hasSchedule: json['hasSchedule'] as bool,
      memberId: json['memberId'] as String,
      name: json['name'] as String,
    );

Map<String, dynamic> _$BookingDoctorToJson(BookingDoctor instance) =>
    <String, dynamic>{
      'hasSchedule': instance.hasSchedule,
      'memberId': instance.memberId,
      'name': instance.name,
    };
