// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'join_online_patient.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

JoinOnlinePatient _$JoinOnlinePatientFromJson(Map<String, dynamic> json) =>
    JoinOnlinePatient(
      commandId: json['commandId'] as String,
      expectVersion: (json['expectVersion'] as num).toInt(),
      intoPatientId: json['intoPatientId'] as String,
    );

Map<String, dynamic> _$JoinOnlinePatientToJson(JoinOnlinePatient instance) =>
    <String, dynamic>{
      'commandId': instance.commandId,
      'expectVersion': instance.expectVersion,
      'intoPatientId': instance.intoPatientId,
    };
