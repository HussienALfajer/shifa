// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'tooth_command.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ToothCommand _$ToothCommandFromJson(Map<String, dynamic> json) => ToothCommand(
  baseVersions: (json['baseVersions'] as List<dynamic>)
      .map((e) => ToothVersion.fromJson(e as Map<String, dynamic>))
      .toList(),
  commandId: json['commandId'] as String,
  deviceTime: DateTime.parse(json['deviceTime'] as String),
  kind: $enumDecode(_$ToothCommandKindEnumMap, json['kind']),
  ask: json['ask'] as bool?,
  charges: (json['charges'] as List<dynamic>?)
      ?.map((e) => ToothCharge.fromJson(e as Map<String, dynamic>))
      .toList(),
  consentAnswer: $enumDecodeNullable(
    _$ConsentAnswerEnumMap,
    json['consentAnswer'],
  ),
  dentition: $enumDecodeNullable(_$DentitionEnumMap, json['dentition']),
  detail: $enumDecodeNullable(_$ToothDetailEnumMap, json['detail']),
  detailText: json['detailText'] as String?,
  diagnosisCode: json['diagnosisCode'] as String?,
  diagnosisKind: $enumDecodeNullable(
    _$ToothDiagnosisKindEnumMap,
    json['diagnosisKind'],
  ),
  doneOn: json['doneOn'] as String?,
  groupId: json['groupId'] as String?,
  item: $enumDecodeNullable(_$ToothItemEnumMap, json['item']),
  keep: (json['keep'] as List<dynamic>?)?.map((e) => e as String).toList(),
  listVersion: json['listVersion'] as String?,
  milkTeeth: (json['milkTeeth'] as List<dynamic>?)
      ?.map((e) => (e as num).toInt())
      .toList(),
  parts: (json['parts'] as List<dynamic>?)
      ?.map((e) => ToothPart.fromJson(e as Map<String, dynamic>))
      .toList(),
  reason: $enumDecodeNullable(_$ExtractionReasonEnumMap, json['reason']),
  reasonText: json['reasonText'] as String?,
  recordId: json['recordId'] as String?,
  referred: json['referred'] as bool?,
  status: $enumDecodeNullable(_$ToothStatusEnumMap, json['status']),
  surfaces: (json['surfaces'] as List<dynamic>?)
      ?.map((e) => $enumDecode(_$ToothSurfaceEnumMap, e))
      .toList(),
  text: json['text'] as String?,
  tooth: (json['tooth'] as num?)?.toInt(),
  wrongReason: json['wrongReason'] as String?,
  after:
      (json['after'] as List<dynamic>?)?.map((e) => e as String).toList() ??
      const [],
  ends:
      (json['ends'] as List<dynamic>?)?.map((e) => e as String).toList() ??
      const [],
);

Map<String, dynamic> _$ToothCommandToJson(ToothCommand instance) =>
    <String, dynamic>{
      'after': instance.after,
      'ask': ?instance.ask,
      'baseVersions': instance.baseVersions,
      'charges': ?instance.charges,
      'commandId': instance.commandId,
      'consentAnswer': ?instance.consentAnswer,
      'dentition': ?instance.dentition,
      'detail': ?instance.detail,
      'detailText': ?instance.detailText,
      'deviceTime': instance.deviceTime.toIso8601String(),
      'diagnosisCode': ?instance.diagnosisCode,
      'diagnosisKind': ?instance.diagnosisKind,
      'doneOn': ?instance.doneOn,
      'ends': instance.ends,
      'groupId': ?instance.groupId,
      'item': ?instance.item,
      'keep': ?instance.keep,
      'kind': instance.kind,
      'listVersion': ?instance.listVersion,
      'milkTeeth': ?instance.milkTeeth,
      'parts': ?instance.parts,
      'reason': ?instance.reason,
      'reasonText': ?instance.reasonText,
      'recordId': ?instance.recordId,
      'referred': ?instance.referred,
      'status': ?instance.status,
      'surfaces': ?instance.surfaces,
      'text': ?instance.text,
      'tooth': ?instance.tooth,
      'wrongReason': ?instance.wrongReason,
    };

const _$ToothCommandKindEnumMap = {
  ToothCommandKind.add: 'add',
  ToothCommandKind.change: 'change',
  ToothCommandKind.remove: 'remove',
  ToothCommandKind.markDone: 'mark_done',
  ToothCommandKind.markWrong: 'mark_wrong',
  ToothCommandKind.note: 'note',
  ToothCommandKind.diagnosis: 'diagnosis',
  ToothCommandKind.dentition: 'dentition',
  ToothCommandKind.undo: 'undo',
  ToothCommandKind.setAside: 'set_aside',
  ToothCommandKind.settle: 'settle',
};

const _$ConsentAnswerEnumMap = {ConsentAnswer.wentOn: 'went_on'};

const _$DentitionEnumMap = {
  Dentition.primary: 'primary',
  Dentition.mixed: 'mixed',
  Dentition.permanent: 'permanent',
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

const _$ToothDiagnosisKindEnumMap = {
  ToothDiagnosisKind.pulp: 'pulp',
  ToothDiagnosisKind.apical: 'apical',
  ToothDiagnosisKind.caries: 'caries',
  ToothDiagnosisKind.gum: 'gum',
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
