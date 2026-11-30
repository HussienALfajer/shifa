// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'create_appointment_type_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CreateAppointmentTypeRequest _$CreateAppointmentTypeRequestFromJson(
  Map<String, dynamic> json,
) => CreateAppointmentTypeRequest(
  bufferMinutes: (json['bufferMinutes'] as num).toInt(),
  colour: $enumDecode(_$BookingColourEnumMap, json['colour']),
  doctorIds: (json['doctorIds'] as List<dynamic>?)
      ?.map((e) => e as String)
      .toList(),
  durationMinutes: (json['durationMinutes'] as num).toInt(),
  name: json['name'] as String,
  roomIds: (json['roomIds'] as List<dynamic>).map((e) => e as String).toList(),
);

Map<String, dynamic> _$CreateAppointmentTypeRequestToJson(
  CreateAppointmentTypeRequest instance,
) => <String, dynamic>{
  'bufferMinutes': instance.bufferMinutes,
  'colour': instance.colour,
  'doctorIds': instance.doctorIds,
  'durationMinutes': instance.durationMinutes,
  'name': instance.name,
  'roomIds': instance.roomIds,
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
