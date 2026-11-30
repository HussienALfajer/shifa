// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'appointment_type_counts.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AppointmentTypeCounts _$AppointmentTypeCountsFromJson(
  Map<String, dynamic> json,
) => AppointmentTypeCounts(
  active: (json['active'] as num).toInt(),
  archived: (json['archived'] as num).toInt(),
);

Map<String, dynamic> _$AppointmentTypeCountsToJson(
  AppointmentTypeCounts instance,
) => <String, dynamic>{
  'active': instance.active,
  'archived': instance.archived,
};
