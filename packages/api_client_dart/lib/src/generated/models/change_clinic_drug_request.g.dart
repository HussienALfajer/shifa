// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'change_clinic_drug_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ChangeClinicDrugRequest _$ChangeClinicDrugRequestFromJson(
  Map<String, dynamic> json,
) => ChangeClinicDrugRequest(
  expectVersion: (json['expectVersion'] as num).toInt(),
  form: $enumDecodeNullable(_$DrugFormEnumMap, json['form']),
  group: json['group'] as String?,
  name: json['name'] as String?,
  state: $enumDecodeNullable(_$ClinicDrugStateEnumMap, json['state']),
  strength: json['strength'] as String?,
  tradeName: json['tradeName'] as String?,
);

Map<String, dynamic> _$ChangeClinicDrugRequestToJson(
  ChangeClinicDrugRequest instance,
) => <String, dynamic>{
  'expectVersion': instance.expectVersion,
  'form': ?instance.form,
  'group': ?instance.group,
  'name': ?instance.name,
  'state': ?instance.state,
  'strength': ?instance.strength,
  'tradeName': ?instance.tradeName,
};

const _$DrugFormEnumMap = {
  DrugForm.tablet: 'tablet',
  DrugForm.chewable: 'chewable',
  DrugForm.effervescent: 'effervescent',
  DrugForm.capsule: 'capsule',
  DrugForm.syrup: 'syrup',
  DrugForm.suspension: 'suspension',
  DrugForm.oralDrops: 'oral_drops',
  DrugForm.sachet: 'sachet',
  DrugForm.lozenge: 'lozenge',
  DrugForm.mouthwash: 'mouthwash',
  DrugForm.oralGel: 'oral_gel',
  DrugForm.sublingual: 'sublingual',
  DrugForm.cream: 'cream',
  DrugForm.ointment: 'ointment',
  DrugForm.gel: 'gel',
  DrugForm.lotion: 'lotion',
  DrugForm.solution: 'solution',
  DrugForm.shampoo: 'shampoo',
  DrugForm.powder: 'powder',
  DrugForm.patch: 'patch',
  DrugForm.eyeDrops: 'eye_drops',
  DrugForm.eyeOintment: 'eye_ointment',
  DrugForm.earDrops: 'ear_drops',
  DrugForm.nasalDrops: 'nasal_drops',
  DrugForm.nasalSpray: 'nasal_spray',
  DrugForm.inhaler: 'inhaler',
  DrugForm.nebuliser: 'nebuliser',
  DrugForm.suppository: 'suppository',
  DrugForm.enema: 'enema',
  DrugForm.vaginalTablet: 'vaginal_tablet',
  DrugForm.vaginalCream: 'vaginal_cream',
  DrugForm.injection: 'injection',
  DrugForm.other: 'other',
};

const _$ClinicDrugStateEnumMap = {
  ClinicDrugState.active: 'active',
  ClinicDrugState.archived: 'archived',
};
