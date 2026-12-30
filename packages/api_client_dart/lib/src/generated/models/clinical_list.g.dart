// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinical_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicalList _$ClinicalListFromJson(Map<String, dynamic> json) => ClinicalList(
  hidden: json['hidden'] as bool,
  key: $enumDecode(_$ClinicalListKeyEnumMap, json['key']),
  live: json['live'] as String?,
);

Map<String, dynamic> _$ClinicalListToJson(ClinicalList instance) =>
    <String, dynamic>{
      'hidden': instance.hidden,
      'key': instance.key,
      'live': instance.live,
    };

const _$ClinicalListKeyEnumMap = {
  ClinicalListKey.diagnoses: 'diagnoses',
  ClinicalListKey.allergens: 'allergens',
  ClinicalListKey.phrases: 'phrases',
  ClinicalListKey.vitalRanges: 'vital_ranges',
  ClinicalListKey.drugs: 'drugs',
  ClinicalListKey.rxTemplates: 'rx_templates',
  ClinicalListKey.reportWording: 'report_wording',
  ClinicalListKey.dentalDiagnoses: 'dental_diagnoses',
  ClinicalListKey.consentTexts: 'consent_texts',
};
