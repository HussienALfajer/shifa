// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinical_list_consent.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicalListConsent _$ClinicalListConsentFromJson(Map<String, dynamic> json) =>
    ClinicalListConsent(
      parts: ConsentParts.fromJson(json['parts'] as Map<String, dynamic>),
      statement: json['statement'] as String,
    );

Map<String, dynamic> _$ClinicalListConsentToJson(
  ClinicalListConsent instance,
) => <String, dynamic>{
  'parts': instance.parts,
  'statement': instance.statement,
};
