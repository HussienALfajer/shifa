// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'add_walk_in_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AddWalkInRequest _$AddWalkInRequestFromJson(Map<String, dynamic> json) =>
    AddWalkInRequest(
      branchId: json['branchId'] as String,
      commandId: json['commandId'] as String,
      deviceTime: DateTime.parse(json['deviceTime'] as String),
      doctorMemberId: json['doctorMemberId'] as String,
      typeId: json['typeId'] as String,
      deviceId: json['deviceId'] as String?,
      newPatient: json['newPatient'] == null
          ? null
          : CreatePatientRequest.fromJson(
              json['newPatient'] as Map<String, dynamic>,
            ),
      patientId: json['patientId'] as String?,
    );

Map<String, dynamic> _$AddWalkInRequestToJson(AddWalkInRequest instance) =>
    <String, dynamic>{
      'branchId': instance.branchId,
      'commandId': instance.commandId,
      'deviceId': ?instance.deviceId,
      'deviceTime': instance.deviceTime.toIso8601String(),
      'doctorMemberId': instance.doctorMemberId,
      'newPatient': ?instance.newPatient,
      'patientId': ?instance.patientId,
      'typeId': instance.typeId,
    };
