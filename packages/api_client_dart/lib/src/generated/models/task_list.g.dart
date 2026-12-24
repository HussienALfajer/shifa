// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'task_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TaskList _$TaskListFromJson(Map<String, dynamic> json) => TaskList(
  counts: TaskCounts.fromJson(json['counts'] as Map<String, dynamic>),
  items: (json['items'] as List<dynamic>)
      .map((e) => Task.fromJson(e as Map<String, dynamic>))
      .toList(),
  nextCursor: json['nextCursor'] as String?,
  whatsapp: $enumDecode(_$WhatsAppStateNameEnumMap, json['whatsapp']),
);

Map<String, dynamic> _$TaskListToJson(TaskList instance) => <String, dynamic>{
  'counts': instance.counts,
  'items': instance.items,
  'nextCursor': instance.nextCursor,
  'whatsapp': instance.whatsapp,
};

const _$WhatsAppStateNameEnumMap = {
  WhatsAppStateName.notIncluded: 'not_included',
  WhatsAppStateName.notLinked: 'not_linked',
  WhatsAppStateName.scanning: 'scanning',
  WhatsAppStateName.linking: 'linking',
  WhatsAppStateName.linked: 'linked',
  WhatsAppStateName.unlinkedByPhone: 'unlinked_by_phone',
  WhatsAppStateName.paused: 'paused',
  WhatsAppStateName.awaitingResume: 'awaiting_resume',
  WhatsAppStateName.gatewayDown: 'gateway_down',
  WhatsAppStateName.stoppedByPlatform: 'stopped_by_platform',
};
