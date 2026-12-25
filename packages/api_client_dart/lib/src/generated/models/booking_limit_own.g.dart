// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'booking_limit_own.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BookingLimitOwn _$BookingLimitOwnFromJson(Map<String, dynamic> json) =>
    BookingLimitOwn(
      appointmentId: json['appointmentId'] as String,
      doctorName: json['doctorName'] as String,
      number: (json['number'] as num?)?.toInt(),
      startsAt: DateTime.parse(json['startsAt'] as String),
    );

Map<String, dynamic> _$BookingLimitOwnToJson(BookingLimitOwn instance) =>
    <String, dynamic>{
      'appointmentId': instance.appointmentId,
      'doctorName': instance.doctorName,
      'number': instance.number,
      'startsAt': instance.startsAt.toIso8601String(),
    };
