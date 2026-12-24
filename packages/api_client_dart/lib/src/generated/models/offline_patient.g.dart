// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offline_patient.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OfflinePatient _$OfflinePatientFromJson(Map<String, dynamic> json) =>
    OfflinePatient(
      ageYears: (json['ageYears'] as num).toInt(),
      contactPhone: json['contactPhone'] as String,
      displayName: json['displayName'] as String,
      fileNumber: (json['fileNumber'] as num).toInt(),
      id: json['id'] as String,
      noShowCount: (json['noShowCount'] as num).toInt(),
      optIn: json['optIn'] == null
          ? null
          : OptInInvite.fromJson(json['optIn'] as Map<String, dynamic>),
      sex: $enumDecode(_$SexEnumMap, json['sex']),
    );

Map<String, dynamic> _$OfflinePatientToJson(OfflinePatient instance) =>
    <String, dynamic>{
      'ageYears': instance.ageYears,
      'contactPhone': instance.contactPhone,
      'displayName': instance.displayName,
      'fileNumber': instance.fileNumber,
      'id': instance.id,
      'noShowCount': instance.noShowCount,
      'optIn': instance.optIn,
      'sex': instance.sex,
    };

const _$SexEnumMap = {Sex.male: 'male', Sex.female: 'female'};
