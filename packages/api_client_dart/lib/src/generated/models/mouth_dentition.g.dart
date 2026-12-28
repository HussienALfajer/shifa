// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'mouth_dentition.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MouthDentition _$MouthDentitionFromJson(Map<String, dynamic> json) =>
    MouthDentition(
      allowed: (json['allowed'] as List<dynamic>)
          .map((e) => $enumDecode(_$ToothRecordActionEnumMap, e))
          .toList(),
      dentition: $enumDecode(_$DentitionEnumMap, json['dentition']),
      ended: json['ended'] == null
          ? null
          : ToothRecordEnded.fromJson(json['ended'] as Map<String, dynamic>),
      events: (json['events'] as List<dynamic>)
          .map((e) => DentitionEvent.fromJson(e as Map<String, dynamic>))
          .toList(),
      id: json['id'] as String,
      milkTeeth: (json['milkTeeth'] as List<dynamic>)
          .map((e) => (e as num).toInt())
          .toList(),
      recordedAt: DateTime.parse(json['recordedAt'] as String),
      recordedByName: json['recordedByName'] as String?,
      since: json['since'] as String,
      version: (json['version'] as num).toInt(),
      visitCancelled: json['visitCancelled'] as bool,
      visitId: json['visitId'] as String,
      visitState: $enumDecode(_$VisitStateEnumMap, json['visitState']),
    );

Map<String, dynamic> _$MouthDentitionToJson(MouthDentition instance) =>
    <String, dynamic>{
      'allowed': instance.allowed,
      'dentition': instance.dentition,
      'ended': instance.ended,
      'events': instance.events,
      'id': instance.id,
      'milkTeeth': instance.milkTeeth,
      'recordedAt': instance.recordedAt.toIso8601String(),
      'recordedByName': instance.recordedByName,
      'since': instance.since,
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

const _$DentitionEnumMap = {
  Dentition.primary: 'primary',
  Dentition.mixed: 'mixed',
  Dentition.permanent: 'permanent',
};

const _$VisitStateEnumMap = {
  VisitState.draft: 'draft',
  VisitState.signed: 'signed',
};
