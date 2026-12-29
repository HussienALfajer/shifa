// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'dental_diagnosis_item.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DentalDiagnosisItem _$DentalDiagnosisItemFromJson(Map<String, dynamic> json) =>
    DentalDiagnosisItem(
      code: json['code'] as String,
      kind: $enumDecode(_$ToothDiagnosisKindEnumMap, json['kind']),
      nameAr: json['nameAr'] as String,
      nameEn: json['nameEn'] as String,
    );

Map<String, dynamic> _$DentalDiagnosisItemToJson(
  DentalDiagnosisItem instance,
) => <String, dynamic>{
  'code': instance.code,
  'kind': instance.kind,
  'nameAr': instance.nameAr,
  'nameEn': instance.nameEn,
};

const _$ToothDiagnosisKindEnumMap = {
  ToothDiagnosisKind.pulp: 'pulp',
  ToothDiagnosisKind.apical: 'apical',
  ToothDiagnosisKind.caries: 'caries',
  ToothDiagnosisKind.gum: 'gum',
};
