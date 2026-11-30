// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'appointment_type.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AppointmentType _$AppointmentTypeFromJson(Map<String, dynamic> json) =>
    AppointmentType(
      archivedAt: json['archivedAt'] == null
          ? null
          : DateTime.parse(json['archivedAt'] as String),
      bufferMinutes: (json['bufferMinutes'] as num).toInt(),
      colour: $enumDecode(_$BookingColourEnumMap, json['colour']),
      doctorIds: (json['doctorIds'] as List<dynamic>?)
          ?.map((e) => e as String)
          .toList(),
      doctorNames: (json['doctorNames'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
      durationMinutes: (json['durationMinutes'] as num).toInt(),
      id: json['id'] as String,
      name: json['name'] as String,
      roomBranchIds: (json['roomBranchIds'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
      roomIds: (json['roomIds'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
      roomNames: (json['roomNames'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
      updatedAt: DateTime.parse(json['updatedAt'] as String),
    );

Map<String, dynamic> _$AppointmentTypeToJson(AppointmentType instance) =>
    <String, dynamic>{
      'archivedAt': instance.archivedAt?.toIso8601String(),
      'bufferMinutes': instance.bufferMinutes,
      'colour': instance.colour,
      'doctorIds': instance.doctorIds,
      'doctorNames': instance.doctorNames,
      'durationMinutes': instance.durationMinutes,
      'id': instance.id,
      'name': instance.name,
      'roomBranchIds': instance.roomBranchIds,
      'roomIds': instance.roomIds,
      'roomNames': instance.roomNames,
      'updatedAt': instance.updatedAt.toIso8601String(),
    };

const _$BookingColourEnumMap = {
  BookingColour.teal: 'teal',
  BookingColour.blue: 'blue',
  BookingColour.indigo: 'indigo',
  BookingColour.plum: 'plum',
  BookingColour.rose: 'rose',
  BookingColour.amber: 'amber',
  BookingColour.olive: 'olive',
  BookingColour.slate: 'slate',
};
