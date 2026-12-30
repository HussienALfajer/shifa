// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinical_list_item.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicalListItem _$ClinicalListItemFromJson(Map<String, dynamic> json) =>
    ClinicalListItem(
      code: json['code'] as String,
      high: json['high'] as String?,
      lateral: json['lateral'] as bool?,
      low: json['low'] as String?,
      nameAr: json['nameAr'] as String?,
      nameEn: json['nameEn'] as String?,
      consent: json['consent'] == null
          ? null
          : ClinicalListConsent.fromJson(
              json['consent'] as Map<String, dynamic>,
            ),
      diagnosisKind: $enumDecodeNullable(
        _$ToothDiagnosisKindEnumMap,
        json['diagnosisKind'],
      ),
      drug: json['drug'] == null
          ? null
          : ClinicalListDrug.fromJson(json['drug'] as Map<String, dynamic>),
      lines: (json['lines'] as List<dynamic>?)
          ?.map((e) => ClinicalListRxLine.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$ClinicalListItemToJson(ClinicalListItem instance) =>
    <String, dynamic>{
      'code': instance.code,
      'consent': ?instance.consent,
      'diagnosisKind': ?instance.diagnosisKind,
      'drug': ?instance.drug,
      'high': instance.high,
      'lateral': instance.lateral,
      'lines': ?instance.lines,
      'low': instance.low,
      'nameAr': instance.nameAr,
      'nameEn': instance.nameEn,
    };

const _$ToothDiagnosisKindEnumMap = {
  ToothDiagnosisKind.pulp: 'pulp',
  ToothDiagnosisKind.apical: 'apical',
  ToothDiagnosisKind.caries: 'caries',
  ToothDiagnosisKind.gum: 'gum',
};
