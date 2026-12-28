// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'tooth_record.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ToothRecord _$ToothRecordFromJson(Map<String, dynamic> json) => ToothRecord(
  allowed: (json['allowed'] as List<dynamic>)
      .map((e) => $enumDecode(_$ToothRecordActionEnumMap, e))
      .toList(),
  area: $enumDecodeNullable(_$MouthAreaEnumMap, json['area']),
  beside: json['beside'] as bool,
  detail: $enumDecodeNullable(_$ToothDetailEnumMap, json['detail']),
  detailText: json['detailText'] as String?,
  doneOn: json['doneOn'] as String?,
  ended: json['ended'] == null
      ? null
      : ToothRecordEnded.fromJson(json['ended'] as Map<String, dynamic>),
  events: (json['events'] as List<dynamic>)
      .map((e) => ToothRecordEvent.fromJson(e as Map<String, dynamic>))
      .toList(),
  groupId: json['groupId'] as String?,
  id: json['id'] as String,
  item: $enumDecode(_$ToothItemEnumMap, json['item']),
  reason: $enumDecodeNullable(_$ExtractionReasonEnumMap, json['reason']),
  reasonText: json['reasonText'] as String?,
  recordedAt: DateTime.parse(json['recordedAt'] as String),
  recordedByName: json['recordedByName'] as String?,
  referred: json['referred'] as bool,
  role: $enumDecodeNullable(_$BridgeRoleEnumMap, json['role']),
  since: json['since'] as String,
  status: $enumDecode(_$ToothStatusEnumMap, json['status']),
  surfaces: (json['surfaces'] as List<dynamic>)
      .map((e) => $enumDecode(_$ToothSurfaceEnumMap, e))
      .toList(),
  tooth: (json['tooth'] as num?)?.toInt(),
  version: (json['version'] as num).toInt(),
  visitCancelled: json['visitCancelled'] as bool,
  visitId: json['visitId'] as String,
  visitState: $enumDecode(_$VisitStateEnumMap, json['visitState']),
);

Map<String, dynamic> _$ToothRecordToJson(ToothRecord instance) =>
    <String, dynamic>{
      'allowed': instance.allowed,
      'area': instance.area,
      'beside': instance.beside,
      'detail': instance.detail,
      'detailText': instance.detailText,
      'doneOn': instance.doneOn,
      'ended': instance.ended,
      'events': instance.events,
      'groupId': instance.groupId,
      'id': instance.id,
      'item': instance.item,
      'reason': instance.reason,
      'reasonText': instance.reasonText,
      'recordedAt': instance.recordedAt.toIso8601String(),
      'recordedByName': instance.recordedByName,
      'referred': instance.referred,
      'role': instance.role,
      'since': instance.since,
      'status': instance.status,
      'surfaces': instance.surfaces,
      'tooth': instance.tooth,
      'version': instance.version,
      'visitCancelled': instance.visitCancelled,
      'visitId': instance.visitId,
      'visitState': instance.visitState,
    };

const _$ToothRecordActionEnumMap = {
  ToothRecordAction.change: 'change',
  ToothRecordAction.remove: 'remove',
  ToothRecordAction.markDone: 'mark_done',
  ToothRecordAction.markWrong: 'mark_wrong',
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

const _$VisitStateEnumMap = {
  VisitState.draft: 'draft',
  VisitState.signed: 'signed',
};
