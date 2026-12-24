// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'freed_place.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FreedPlace _$FreedPlaceFromJson(Map<String, dynamic> json) => FreedPlace(
  doctorId: json['doctorId'] as String,
  minutes: (json['minutes'] as num).toInt(),
  startsAt: DateTime.parse(json['startsAt'] as String),
);

Map<String, dynamic> _$FreedPlaceToJson(FreedPlace instance) =>
    <String, dynamic>{
      'doctorId': instance.doctorId,
      'minutes': instance.minutes,
      'startsAt': instance.startsAt.toIso8601String(),
    };
