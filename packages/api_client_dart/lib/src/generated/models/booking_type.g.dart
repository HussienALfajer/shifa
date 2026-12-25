// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'booking_type.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BookingType _$BookingTypeFromJson(Map<String, dynamic> json) => BookingType(
  id: json['id'] as String,
  minutes: (json['minutes'] as num).toInt(),
  name: json['name'] as String,
);

Map<String, dynamic> _$BookingTypeToJson(BookingType instance) =>
    <String, dynamic>{
      'id': instance.id,
      'minutes': instance.minutes,
      'name': instance.name,
    };
