// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'treatment_fit.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TreatmentFit _$TreatmentFitFromJson(Map<String, dynamic> json) => TreatmentFit(
  details: (json['details'] as List<dynamic>)
      .map((e) => $enumDecode(_$ToothDetailEnumMap, e))
      .toList(),
  item: $enumDecode(_$ToothItemEnumMap, json['item']),
);

Map<String, dynamic> _$TreatmentFitToJson(TreatmentFit instance) =>
    <String, dynamic>{'details': instance.details, 'item': instance.item};

const _$ToothDetailEnumMap = {
  ToothDetail.shallow: 'shallow',
  ToothDetail.medium: 'medium',
  ToothDetail.deep: 'deep',
  ToothDetail.composite: 'composite',
  ToothDetail.amalgam: 'amalgam',
  ToothDetail.glassIonomer: 'glass_ionomer',
  ToothDetail.temporary: 'temporary',
  ToothDetail.zirconia: 'zirconia',
  ToothDetail.porcelainMetal: 'porcelain_metal',
  ToothDetail.emax: 'emax',
  ToothDetail.metal: 'metal',
  ToothDetail.porcelain: 'porcelain',
  ToothDetail.inCrown: 'in_crown',
  ToothDetail.inRoot: 'in_root',
  ToothDetail.inBoth: 'in_both',
  ToothDetail.grade1: 'grade_1',
  ToothDetail.grade2: 'grade_2',
  ToothDetail.grade3: 'grade_3',
  ToothDetail.inBone: 'in_bone',
  ToothDetail.inGum: 'in_gum',
  ToothDetail.fibre: 'fibre',
  ToothDetail.castMetal: 'cast_metal',
  ToothDetail.full: 'full',
  ToothDetail.partial: 'partial',
};

const _$ToothItemEnumMap = {
  ToothItem.caries: 'caries',
  ToothItem.fracture: 'fracture',
  ToothItem.rootRemnant: 'root_remnant',
  ToothItem.periapicalLesion: 'periapical_lesion',
  ToothItem.mobility: 'mobility',
  ToothItem.impacted: 'impacted',
  ToothItem.partlyErupted: 'partly_erupted',
  ToothItem.watch: 'watch',
  ToothItem.missing: 'missing',
  ToothItem.extracted: 'extracted',
  ToothItem.filling: 'filling',
  ToothItem.crown: 'crown',
  ToothItem.steelCrown: 'steel_crown',
  ToothItem.veneer: 'veneer',
  ToothItem.rootCanal: 'root_canal',
  ToothItem.postCore: 'post_core',
  ToothItem.implant: 'implant',
  ToothItem.bridge: 'bridge',
  ToothItem.denture: 'denture',
  ToothItem.pulpotomy: 'pulpotomy',
  ToothItem.sealant: 'sealant',
  ToothItem.fluorideVarnish: 'fluoride_varnish',
  ToothItem.spaceMaintainer: 'space_maintainer',
  ToothItem.scaling: 'scaling',
};
