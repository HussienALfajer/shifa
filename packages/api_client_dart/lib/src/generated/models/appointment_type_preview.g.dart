// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'appointment_type_preview.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AppointmentTypePreview _$AppointmentTypePreviewFromJson(
  Map<String, dynamic> json,
) => AppointmentTypePreview(
  affectedCount: (json['affectedCount'] as num).toInt(),
  byDoctor: (json['byDoctor'] as List<dynamic>)
      .map((e) => AffectedByDoctor.fromJson(e as Map<String, dynamic>))
      .toList(),
  byRoom: (json['byRoom'] as List<dynamic>)
      .map((e) => AffectedByRoom.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$AppointmentTypePreviewToJson(
  AppointmentTypePreview instance,
) => <String, dynamic>{
  'affectedCount': instance.affectedCount,
  'byDoctor': instance.byDoctor,
  'byRoom': instance.byRoom,
};
