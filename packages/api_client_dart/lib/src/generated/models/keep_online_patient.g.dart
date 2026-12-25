// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'keep_online_patient.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

KeepOnlinePatient _$KeepOnlinePatientFromJson(Map<String, dynamic> json) =>
    KeepOnlinePatient(
      commandId: json['commandId'] as String,
      expectVersion: (json['expectVersion'] as num).toInt(),
    );

Map<String, dynamic> _$KeepOnlinePatientToJson(KeepOnlinePatient instance) =>
    <String, dynamic>{
      'commandId': instance.commandId,
      'expectVersion': instance.expectVersion,
    };
