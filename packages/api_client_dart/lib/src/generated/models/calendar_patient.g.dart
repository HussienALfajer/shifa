// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'calendar_patient.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CalendarPatient _$CalendarPatientFromJson(Map<String, dynamic> json) =>
    CalendarPatient(
      displayName: json['displayName'] as String,
      fileNumber: (json['fileNumber'] as num).toInt(),
      id: json['id'] as String,
      noShowCount: (json['noShowCount'] as num).toInt(),
      contactPhone: json['contactPhone'] as String?,
    );

Map<String, dynamic> _$CalendarPatientToJson(CalendarPatient instance) =>
    <String, dynamic>{
      'contactPhone': ?instance.contactPhone,
      'displayName': instance.displayName,
      'fileNumber': instance.fileNumber,
      'id': instance.id,
      'noShowCount': instance.noShowCount,
    };
