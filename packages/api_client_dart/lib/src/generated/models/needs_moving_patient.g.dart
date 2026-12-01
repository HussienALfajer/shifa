// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'needs_moving_patient.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NeedsMovingPatient _$NeedsMovingPatientFromJson(Map<String, dynamic> json) =>
    NeedsMovingPatient(
      contactPhone: json['contactPhone'] as String,
      displayName: json['displayName'] as String,
      fileNumber: (json['fileNumber'] as num).toInt(),
      id: json['id'] as String,
      noShowCount: (json['noShowCount'] as num).toInt(),
    );

Map<String, dynamic> _$NeedsMovingPatientToJson(NeedsMovingPatient instance) =>
    <String, dynamic>{
      'contactPhone': instance.contactPhone,
      'displayName': instance.displayName,
      'fileNumber': instance.fileNumber,
      'id': instance.id,
      'noShowCount': instance.noShowCount,
    };
