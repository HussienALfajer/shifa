// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'attach_visit.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AttachVisit _$AttachVisitFromJson(Map<String, dynamic> json) => AttachVisit(
  doctorName: json['doctorName'] as String?,
  id: json['id'] as String,
  startedAt: json['startedAt'] == null
      ? null
      : DateTime.parse(json['startedAt'] as String),
);

Map<String, dynamic> _$AttachVisitToJson(AttachVisit instance) =>
    <String, dynamic>{
      'doctorName': instance.doctorName,
      'id': instance.id,
      'startedAt': instance.startedAt?.toIso8601String(),
    };
