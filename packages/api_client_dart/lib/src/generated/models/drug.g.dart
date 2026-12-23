// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'drug.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Drug _$DrugFromJson(Map<String, dynamic> json) => Drug(
  form: $enumDecode(_$DrugFormEnumMap, json['form']),
  group: json['group'] as String?,
  id: json['id'] as String,
  nameAr: json['nameAr'] as String?,
  nameLatin: json['nameLatin'] as String?,
  route: $enumDecode(_$DrugRouteEnumMap, json['route']),
  source: $enumDecode(_$DrugSourceEnumMap, json['source']),
  special: json['special'] as bool,
  state: $enumDecode(_$DrugStateEnumMap, json['state']),
  strength: json['strength'] as String?,
  tradeNames: (json['tradeNames'] as List<dynamic>)
      .map((e) => e as String)
      .toList(),
);

Map<String, dynamic> _$DrugToJson(Drug instance) => <String, dynamic>{
  'form': instance.form,
  'group': instance.group,
  'id': instance.id,
  'nameAr': instance.nameAr,
  'nameLatin': instance.nameLatin,
  'route': instance.route,
  'source': instance.source,
  'special': instance.special,
  'state': instance.state,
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

const _$DrugSourceEnumMap = {
  DrugSource.platform: 'platform',
  DrugSource.clinic: 'clinic',
};

const _$DrugStateEnumMap = {
  DrugState.active: 'active',
  DrugState.archived: 'archived',
  DrugState.withdrawn: 'withdrawn',
};
