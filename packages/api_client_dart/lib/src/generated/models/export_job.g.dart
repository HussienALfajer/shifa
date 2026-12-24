// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'export_job.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ExportJob _$ExportJobFromJson(Map<String, dynamic> json) => ExportJob(
  allowed: (json['allowed'] as List<dynamic>)
      .map((e) => $enumDecode(_$ClinicExportActionEnumMap, e))
      .toList(),
  clinical: json['clinical'] as bool,
  done: (json['done'] as num).toInt(),
  endedAt: json['endedAt'] == null
      ? null
      : DateTime.parse(json['endedAt'] as String),
  endedBy: json['endedBy'] == null
      ? null
      : ClinicExportPerson.fromJson(json['endedBy'] as Map<String, dynamic>),
  expiresAt: json['expiresAt'] == null
      ? null
      : DateTime.parse(json['expiresAt'] as String),
  id: json['id'] as String,
  mine: json['mine'] as bool,
  parts: (json['parts'] as List<dynamic>)
      .map((e) => ClinicExportPart.fromJson(e as Map<String, dynamic>))
      .toList(),
  place: (json['place'] as num?)?.toInt(),
  progressPct: (json['progressPct'] as num).toInt(),
  readyAt: json['readyAt'] == null
      ? null
      : DateTime.parse(json['readyAt'] as String),
  startedAt: DateTime.parse(json['startedAt'] as String),
  startedBy: ClinicExportPerson.fromJson(
    json['startedBy'] as Map<String, dynamic>,
  ),
  state: $enumDecode(_$ClinicExportStateNameEnumMap, json['state']),
  step: $enumDecodeNullable(_$ClinicExportStepNameEnumMap, json['step']),
  total: (json['total'] as num).toInt(),
  withFiles: json['withFiles'] as bool,
);

Map<String, dynamic> _$ExportJobToJson(ExportJob instance) => <String, dynamic>{
  'allowed': instance.allowed,
  'clinical': instance.clinical,
  'done': instance.done,
  'endedAt': instance.endedAt?.toIso8601String(),
  'endedBy': instance.endedBy,
  'expiresAt': instance.expiresAt?.toIso8601String(),
  'id': instance.id,
  'mine': instance.mine,
  'parts': instance.parts,
  'place': instance.place,
  'progressPct': instance.progressPct,
  'readyAt': instance.readyAt?.toIso8601String(),
  'startedAt': instance.startedAt.toIso8601String(),
  'startedBy': instance.startedBy,
  'state': instance.state,
  'step': instance.step,
  'total': instance.total,
  'withFiles': instance.withFiles,
};

const _$ClinicExportActionEnumMap = {
  ClinicExportAction.download: 'download',
  ClinicExportAction.delete: 'delete',
  ClinicExportAction.cancel: 'cancel',
  ClinicExportAction.restart: 'restart',
};

const _$ClinicExportStateNameEnumMap = {
  ClinicExportStateName.waiting: 'waiting',
  ClinicExportStateName.running: 'running',
  ClinicExportStateName.stopped: 'stopped',
  ClinicExportStateName.ready: 'ready',
  ClinicExportStateName.failed: 'failed',
  ClinicExportStateName.deleted: 'deleted',
  ClinicExportStateName.expired: 'expired',
};

const _$ClinicExportStepNameEnumMap = {
  ClinicExportStepName.tables: 'tables',
  ClinicExportStepName.books: 'books',
  ClinicExportStepName.files: 'files',
  ClinicExportStepName.seal: 'seal',
};
