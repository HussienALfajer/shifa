// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinic_drug.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicDrug _$ClinicDrugFromJson(Map<String, dynamic> json) => ClinicDrug(
  addedByName: json['addedByName'] as String?,
  allowed: (json['allowed'] as List<dynamic>)
      .map((e) => $enumDecode(_$ClinicDrugActionEnumMap, e))
      .toList(),
  drug: Drug.fromJson(json['drug'] as Map<String, dynamic>),
  useCount: (json['useCount'] as num).toInt(),
  version: (json['version'] as num).toInt(),
);

Map<String, dynamic> _$ClinicDrugToJson(ClinicDrug instance) =>
    <String, dynamic>{
      'addedByName': instance.addedByName,
      'allowed': instance.allowed,
      'drug': instance.drug,
      'useCount': instance.useCount,
      'version': instance.version,
    };

const _$ClinicDrugActionEnumMap = {
  ClinicDrugAction.editDrug: 'edit_drug',
  ClinicDrugAction.archiveDrug: 'archive_drug',
};
