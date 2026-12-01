// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'appointment_patient.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AppointmentPatient _$AppointmentPatientFromJson(Map<String, dynamic> json) =>
    AppointmentPatient(
      displayName: json['displayName'] as String,
      fileNumber: (json['fileNumber'] as num).toInt(),
      id: json['id'] as String,
      noShowCount: (json['noShowCount'] as num).toInt(),
    );

Map<String, dynamic> _$AppointmentPatientToJson(AppointmentPatient instance) =>
    <String, dynamic>{
      'displayName': instance.displayName,
      'fileNumber': instance.fileNumber,
      'id': instance.id,
      'noShowCount': instance.noShowCount,
    };
