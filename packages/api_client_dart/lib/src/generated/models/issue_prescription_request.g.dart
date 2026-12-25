// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'issue_prescription_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

IssuePrescriptionRequest _$IssuePrescriptionRequestFromJson(
  Map<String, dynamic> json,
) => IssuePrescriptionRequest(
  commandId: json['commandId'] as String,
  diagnosis: json['diagnosis'] as bool,
  expectVersion: (json['expectVersion'] as num).toInt(),
  medicationLineIds: (json['medicationLineIds'] as List<dynamic>)
      .map((e) => e as String)
      .toList(),
  signing: $enumDecode(_$SigningChoiceEnumMap, json['signing']),
  showInApp: json['showInApp'] as bool?,
);

Map<String, dynamic> _$IssuePrescriptionRequestToJson(
  IssuePrescriptionRequest instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'diagnosis': instance.diagnosis,
  'expectVersion': instance.expectVersion,
  'medicationLineIds': instance.medicationLineIds,
  'showInApp': ?instance.showInApp,
  'signing': instance.signing,
};

const _$SigningChoiceEnumMap = {
  SigningChoice.hand: 'hand',
  SigningChoice.image: 'image',
};
