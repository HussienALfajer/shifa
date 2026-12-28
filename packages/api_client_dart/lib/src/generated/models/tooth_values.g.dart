// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'tooth_values.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ToothValues _$ToothValuesFromJson(Map<String, dynamic> json) => ToothValues(
  detail: $enumDecodeNullable(_$ToothDetailEnumMap, json['detail']),
  detailText: json['detailText'] as String?,
  doneOn: json['doneOn'] as String?,
  groupId: json['groupId'] as String?,
  item: $enumDecode(_$ToothItemEnumMap, json['item']),
  reason: $enumDecodeNullable(_$ExtractionReasonEnumMap, json['reason']),
  reasonText: json['reasonText'] as String?,
  referred: json['referred'] as bool,
  role: $enumDecodeNullable(_$BridgeRoleEnumMap, json['role']),
  status: $enumDecode(_$ToothStatusEnumMap, json['status']),
  surfaces: (json['surfaces'] as List<dynamic>)
      .map((e) => $enumDecode(_$ToothSurfaceEnumMap, e))
      .toList(),
);

Map<String, dynamic> _$ToothValuesToJson(ToothValues instance) =>
    <String, dynamic>{
      'detail': instance.detail,
      'detailText': instance.detailText,
      'doneOn': instance.doneOn,
      'groupId': instance.groupId,
      'item': instance.item,
      'reason': instance.reason,
      'reasonText': instance.reasonText,
      'referred': instance.referred,
      'role': instance.role,
      'status': instance.status,
      'surfaces': instance.surfaces,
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

const _$ExtractionReasonEnumMap = {
  ExtractionReason.unrestorableCaries: 'unrestorable_caries',
  ExtractionReason.unrestorableFracture: 'unrestorable_fracture',
  ExtractionReason.gumMobility: 'gum_mobility',
  ExtractionReason.impaction: 'impaction',
  ExtractionReason.orthodonticRequest: 'orthodontic_request',
  ExtractionReason.milkToothDue: 'milk_tooth_due',
};

const _$BridgeRoleEnumMap = {
  BridgeRole.abutment: 'abutment',
  BridgeRole.pontic: 'pontic',
  BridgeRole.cantilever: 'cantilever',
};

const _$ToothStatusEnumMap = {
  ToothStatus.finding: 'finding',
  ToothStatus.planned: 'planned',
  ToothStatus.doneHere: 'done_here',
  ToothStatus.existing: 'existing',
  ToothStatus.hereBefore: 'here_before',
  ToothStatus.elsewhere: 'elsewhere',
};

const _$ToothSurfaceEnumMap = {
  ToothSurface.m: 'M',
  ToothSurface.o: 'O',
  ToothSurface.d: 'D',
  ToothSurface.b: 'B',
  ToothSurface.l: 'L',
  ToothSurface.v: 'V',
};
