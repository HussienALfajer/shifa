// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'today_patient.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TodayPatient _$TodayPatientFromJson(Map<String, dynamic> json) => TodayPatient(
  displayName: json['displayName'] as String,
  fileNumber: (json['fileNumber'] as num).toInt(),
);

Map<String, dynamic> _$TodayPatientToJson(TodayPatient instance) =>
    <String, dynamic>{
      'displayName': instance.displayName,
      'fileNumber': instance.fileNumber,
    };
