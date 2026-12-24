// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'save_prescription_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SavePrescriptionRequest _$SavePrescriptionRequestFromJson(
  Map<String, dynamic> json,
) => SavePrescriptionRequest(
  advice: json['advice'] as String?,
  commandId: json['commandId'] as String,
  deviceTime: DateTime.parse(json['deviceTime'] as String),
  expectVersion: (json['expectVersion'] as num).toInt(),
  lines: (json['lines'] as List<dynamic>)
      .map((e) => RxLineInput.fromJson(e as Map<String, dynamic>))
      .toList(),
  usedTemplateId: json['usedTemplateId'] as String?,
);

Map<String, dynamic> _$SavePrescriptionRequestToJson(
  SavePrescriptionRequest instance,
) => <String, dynamic>{
  'advice': instance.advice,
  'commandId': instance.commandId,
  'deviceTime': instance.deviceTime.toIso8601String(),
  'expectVersion': instance.expectVersion,
  'lines': instance.lines,
  'usedTemplateId': ?instance.usedTemplateId,
};
