// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'tooth_diagnosis.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ToothDiagnosis _$ToothDiagnosisFromJson(Map<String, dynamic> json) =>
    ToothDiagnosis(
      allowed: (json['allowed'] as List<dynamic>)
          .map((e) => $enumDecode(_$ToothRecordActionEnumMap, e))
          .toList(),
      code: json['code'] as String?,
      ended: json['ended'] == null
          ? null
          : ToothRecordEnded.fromJson(json['ended'] as Map<String, dynamic>),
      events: (json['events'] as List<dynamic>)
          .map((e) => ToothDiagnosisEvent.fromJson(e as Map<String, dynamic>))
          .toList(),
      id: json['id'] as String,
      kind: $enumDecode(_$ToothDiagnosisKindEnumMap, json['kind']),
      listVersion: json['listVersion'] as String?,
      recordedAt: DateTime.parse(json['recordedAt'] as String),
      recordedByName: json['recordedByName'] as String?,
      since: json['since'] as String,
      text: json['text'] as String,
      tooth: (json['tooth'] as num).toInt(),
      version: (json['version'] as num).toInt(),
      visitCancelled: json['visitCancelled'] as bool,
      visitId: json['visitId'] as String,
      visitState: $enumDecode(_$VisitStateEnumMap, json['visitState']),
    );

Map<String, dynamic> _$ToothDiagnosisToJson(ToothDiagnosis instance) =>
    <String, dynamic>{
      'allowed': instance.allowed,
      'code': instance.code,
      'ended': instance.ended,
      'events': instance.events,
      'id': instance.id,
      'kind': instance.kind,
      'listVersion': instance.listVersion,
      'recordedAt': instance.recordedAt.toIso8601String(),
      'recordedByName': instance.recordedByName,
      'since': instance.since,
      'text': instance.text,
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

const _$ToothDiagnosisKindEnumMap = {
  ToothDiagnosisKind.pulp: 'pulp',
  ToothDiagnosisKind.apical: 'apical',
  ToothDiagnosisKind.caries: 'caries',
  ToothDiagnosisKind.gum: 'gum',
};

const _$VisitStateEnumMap = {
  VisitState.draft: 'draft',
  VisitState.signed: 'signed',
};
