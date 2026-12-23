// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinical_list_drug.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicalListDrug _$ClinicalListDrugFromJson(Map<String, dynamic> json) =>
    ClinicalListDrug(
      form: $enumDecode(_$DrugFormEnumMap, json['form']),
      group: json['group'] as String,
      groupNameAr: json['groupNameAr'] as String,
      route: $enumDecode(_$DrugRouteEnumMap, json['route']),
      special: json['special'] as bool,
      strength: json['strength'] as String,
      tradeNames: (json['tradeNames'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
    );

Map<String, dynamic> _$ClinicalListDrugToJson(ClinicalListDrug instance) =>
    <String, dynamic>{
      'form': instance.form,
      'group': instance.group,
      'groupNameAr': instance.groupNameAr,
      'route': instance.route,
      'special': instance.special,
      'strength': instance.strength,
      'tradeNames': instance.tradeNames,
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

const _$DrugRouteEnumMap = {
  DrugRoute.oral: 'oral',
  DrugRoute.mouth: 'mouth',
  DrugRoute.skin: 'skin',
  DrugRoute.eye: 'eye',
  DrugRoute.ear: 'ear',
  DrugRoute.nose: 'nose',
  DrugRoute.inhaled: 'inhaled',
  DrugRoute.rectal: 'rectal',
  DrugRoute.vaginal: 'vaginal',
  DrugRoute.injection: 'injection',
  DrugRoute.other: 'other',
};
