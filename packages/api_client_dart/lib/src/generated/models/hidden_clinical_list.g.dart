// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'hidden_clinical_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

HiddenClinicalList _$HiddenClinicalListFromJson(Map<String, dynamic> json) =>
    HiddenClinicalList(
      alsoHidden: (json['alsoHidden'] as List<dynamic>)
          .map((e) => $enumDecode(_$ClinicalListKeyEnumMap, e))
          .toList(),
      hidden: json['hidden'] as bool,
      key: $enumDecode(_$ClinicalListKeyEnumMap, json['key']),
      live: json['live'] as String?,
    );

Map<String, dynamic> _$HiddenClinicalListToJson(HiddenClinicalList instance) =>
    <String, dynamic>{
      'alsoHidden': instance.alsoHidden,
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
