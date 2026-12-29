// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'mouth_settlement.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MouthSettlement _$MouthSettlementFromJson(Map<String, dynamic> json) =>
    MouthSettlement(
      allowed: (json['allowed'] as List<dynamic>)
          .map((e) => $enumDecode(_$ToothRecordActionEnumMap, e))
          .toList(),
      ended: json['ended'] == null
          ? null
          : ToothRecordEnded.fromJson(json['ended'] as Map<String, dynamic>),
      events: (json['events'] as List<dynamic>)
          .map((e) => MouthSettlementEvent.fromJson(e as Map<String, dynamic>))
          .toList(),
      id: json['id'] as String,
      recordedAt: DateTime.parse(json['recordedAt'] as String),
      recordedByName: json['recordedByName'] as String?,
      since: json['since'] as String,
      tooth: (json['tooth'] as num?)?.toInt(),
      version: (json['version'] as num).toInt(),
      visitCancelled: json['visitCancelled'] as bool,
      visitId: json['visitId'] as String,
      visitState: $enumDecode(_$VisitStateEnumMap, json['visitState']),
    );

Map<String, dynamic> _$MouthSettlementToJson(MouthSettlement instance) =>
    <String, dynamic>{
      'allowed': instance.allowed,
      'ended': instance.ended,
      'events': instance.events,
      'id': instance.id,
      'recordedAt': instance.recordedAt.toIso8601String(),
      'recordedByName': instance.recordedByName,
      'since': instance.since,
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

const _$VisitStateEnumMap = {
  VisitState.draft: 'draft',
  VisitState.signed: 'signed',
};
