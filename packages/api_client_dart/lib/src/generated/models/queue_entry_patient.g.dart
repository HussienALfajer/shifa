// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_entry_patient.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueEntryPatient _$QueueEntryPatientFromJson(Map<String, dynamic> json) =>
    QueueEntryPatient(
      ageYears: (json['ageYears'] as num?)?.toInt(),
      displayName: json['displayName'] as String,
      fileNumber: (json['fileNumber'] as num).toInt(),
      id: json['id'] as String,
      noShowCount: (json['noShowCount'] as num).toInt(),
    );

Map<String, dynamic> _$QueueEntryPatientToJson(QueueEntryPatient instance) =>
    <String, dynamic>{
      'ageYears': instance.ageYears,
      'displayName': instance.displayName,
      'fileNumber': instance.fileNumber,
      'id': instance.id,
      'noShowCount': instance.noShowCount,
    };
