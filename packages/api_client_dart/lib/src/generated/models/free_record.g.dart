// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'free_record.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FreeRecord _$FreeRecordFromJson(Map<String, dynamic> json) => FreeRecord(
  area: $enumDecodeNullable(_$MouthAreaEnumMap, json['area']),
  detail: $enumDecodeNullable(_$ToothDetailEnumMap, json['detail']),
  item: $enumDecode(_$ToothItemEnumMap, json['item']),
  recordIds: (json['recordIds'] as List<dynamic>)
      .map((e) => e as String)
      .toList(),
  serviceIds: (json['serviceIds'] as List<dynamic>)
      .map((e) => e as String)
      .toList(),
  teeth: (json['teeth'] as List<dynamic>)
      .map((e) => (e as num).toInt())
      .toList(),
);

Map<String, dynamic> _$FreeRecordToJson(FreeRecord instance) =>
    <String, dynamic>{
      'area': instance.area,
      'detail': instance.detail,
      'item': instance.item,
      'recordIds': instance.recordIds,
      'serviceIds': instance.serviceIds,
      'teeth': instance.teeth,
    };

const _$MouthAreaEnumMap = {
  MouthArea.mouth: 'mouth',
  MouthArea.upper: 'upper',
  MouthArea.lower: 'lower',
  MouthArea.q1: 'q1',
  MouthArea.q2: 'q2',
  MouthArea.q3: 'q3',
  MouthArea.q4: 'q4',
};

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
