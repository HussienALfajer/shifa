// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'acknowledge_allergy_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AcknowledgeAllergyRequest _$AcknowledgeAllergyRequestFromJson(
  Map<String, dynamic> json,
) => AcknowledgeAllergyRequest(
  expectVersion: (json['expectVersion'] as num).toInt(),
  reason: json['reason'] as String,
  seen: SeenSafety.fromJson(json['seen'] as Map<String, dynamic>),
);

Map<String, dynamic> _$AcknowledgeAllergyRequestToJson(
  AcknowledgeAllergyRequest instance,
) => <String, dynamic>{
  'expectVersion': instance.expectVersion,
  'reason': instance.reason,
  'seen': instance.seen,
};
