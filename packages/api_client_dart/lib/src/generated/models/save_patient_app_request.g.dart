// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'save_patient_app_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SavePatientAppRequest _$SavePatientAppRequestFromJson(
  Map<String, dynamic> json,
) => SavePatientAppRequest(
  commandId: json['commandId'] as String,
  expectVersion: (json['expectVersion'] as num).toInt(),
  kinds: PatientAppKinds.fromJson(json['kinds'] as Map<String, dynamic>),
  nearDefault: (json['nearDefault'] as num).toInt(),
  selfCheckIn: json['selfCheckIn'] as bool,
);

Map<String, dynamic> _$SavePatientAppRequestToJson(
  SavePatientAppRequest instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'expectVersion': instance.expectVersion,
  'kinds': instance.kinds,
  'nearDefault': instance.nearDefault,
  'selfCheckIn': instance.selfCheckIn,
};
