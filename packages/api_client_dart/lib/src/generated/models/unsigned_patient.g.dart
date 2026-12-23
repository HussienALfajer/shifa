// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'unsigned_patient.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UnsignedPatient _$UnsignedPatientFromJson(Map<String, dynamic> json) =>
    UnsignedPatient(
      displayName: json['displayName'] as String,
      fileNumber: (json['fileNumber'] as num).toInt(),
      id: json['id'] as String,
    );

Map<String, dynamic> _$UnsignedPatientToJson(UnsignedPatient instance) =>
    <String, dynamic>{
      'displayName': instance.displayName,
      'fileNumber': instance.fileNumber,
      'id': instance.id,
    };
