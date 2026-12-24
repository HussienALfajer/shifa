// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'preview_prescription_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PreviewPrescriptionRequest _$PreviewPrescriptionRequestFromJson(
  Map<String, dynamic> json,
) => PreviewPrescriptionRequest(
  diagnosis: json['diagnosis'] as bool,
  signing: $enumDecode(_$SigningChoiceEnumMap, json['signing']),
);

Map<String, dynamic> _$PreviewPrescriptionRequestToJson(
  PreviewPrescriptionRequest instance,
) => <String, dynamic>{
  'diagnosis': instance.diagnosis,
  'signing': instance.signing,
};

const _$SigningChoiceEnumMap = {
  SigningChoice.hand: 'hand',
  SigningChoice.image: 'image',
};
