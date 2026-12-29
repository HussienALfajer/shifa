// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'mouth_settlement_event.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MouthSettlementEvent _$MouthSettlementEventFromJson(
  Map<String, dynamic> json,
) => MouthSettlementEvent(
  at: DateTime.parse(json['at'] as String),
  byName: json['byName'] as String?,
  command: $enumDecode(_$ToothCommandKindEnumMap, json['command']),
  commandId: json['commandId'] as String,
  day: json['day'] as String,
  end: json['end'] == null
      ? null
      : ToothEventEnd.fromJson(json['end'] as Map<String, dynamic>),
  id: json['id'] as String,
  kind: $enumDecode(_$ToothEventKindEnumMap, json['kind']),
  order: (json['order'] as num).toInt(),
  undoes: json['undoes'] as String?,
  version: (json['version'] as num).toInt(),
  visitId: json['visitId'] as String,
);

Map<String, dynamic> _$MouthSettlementEventToJson(
  MouthSettlementEvent instance,
) => <String, dynamic>{
  'at': instance.at.toIso8601String(),
  'byName': instance.byName,
  'command': instance.command,
  'commandId': instance.commandId,
  'day': instance.day,
  'end': instance.end,
  'id': instance.id,
  'kind': instance.kind,
  'order': instance.order,
  'undoes': instance.undoes,
  'version': instance.version,
  'visitId': instance.visitId,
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

const _$ToothEventKindEnumMap = {
  ToothEventKind.added: 'added',
  ToothEventKind.changed: 'changed',
  ToothEventKind.markedDone: 'marked_done',
  ToothEventKind.ended: 'ended',
  ToothEventKind.undone: 'undone',
};
