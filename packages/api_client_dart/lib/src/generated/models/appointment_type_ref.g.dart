// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'appointment_type_ref.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AppointmentTypeRef _$AppointmentTypeRefFromJson(Map<String, dynamic> json) =>
    AppointmentTypeRef(
      colour: json['colour'] as String,
      durationMinutes: (json['durationMinutes'] as num).toInt(),
      id: json['id'] as String,
      name: json['name'] as String,
    );

Map<String, dynamic> _$AppointmentTypeRefToJson(AppointmentTypeRef instance) =>
    <String, dynamic>{
      'colour': instance.colour,
      'durationMinutes': instance.durationMinutes,
      'id': instance.id,
      'name': instance.name,
    };
