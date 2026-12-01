// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'appointment_detail_patient.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AppointmentDetailPatient _$AppointmentDetailPatientFromJson(
  Map<String, dynamic> json,
) => AppointmentDetailPatient(
  birthDate: json['birthDate'] as String,
  contactPhone: json['contactPhone'] as String?,
  displayName: json['displayName'] as String,
  fileNumber: (json['fileNumber'] as num).toInt(),
  id: json['id'] as String,
  noShowCount: (json['noShowCount'] as num).toInt(),
  sex: $enumDecode(_$SexEnumMap, json['sex']),
);

Map<String, dynamic> _$AppointmentDetailPatientToJson(
  AppointmentDetailPatient instance,
) => <String, dynamic>{
  'birthDate': instance.birthDate,
  'contactPhone': instance.contactPhone,
  'displayName': instance.displayName,
  'fileNumber': instance.fileNumber,
  'id': instance.id,
  'noShowCount': instance.noShowCount,
  'sex': instance.sex,
};

const _$SexEnumMap = {Sex.male: 'male', Sex.female: 'female'};
