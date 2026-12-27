// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'home_item.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

HomeItem _$HomeItemFromJson(Map<String, dynamic> json) => HomeItem(
  branches: (json['branches'] as List<dynamic>)
      .map((e) => HomeItemBranch.fromJson(e as Map<String, dynamic>))
      .toList(),
  count: (json['count'] as num).toInt(),
  key: $enumDecode(_$HomeItemKeyEnumMap, json['key']),
  oldestAt: json['oldestAt'] == null
      ? null
      : DateTime.parse(json['oldestAt'] as String),
  parts: json['parts'] == null
      ? null
      : HomeItemParts.fromJson(json['parts'] as Map<String, dynamic>),
);

Map<String, dynamic> _$HomeItemToJson(HomeItem instance) => <String, dynamic>{
  'branches': instance.branches,
  'count': instance.count,
  'key': instance.key,
  'oldestAt': instance.oldestAt?.toIso8601String(),
  'parts': instance.parts,
};

const _$HomeItemKeyEnumMap = {
  HomeItemKey.ownDrawer: 'own_drawer',
  HomeItemKey.unsigned: 'unsigned',
  HomeItemKey.ownMoving: 'own_moving',
  HomeItemKey.drawers: 'drawers',
  HomeItemKey.ratesStale: 'rates_stale',
  HomeItemKey.requests: 'requests',
  HomeItemKey.moving: 'moving',
  HomeItemKey.messages: 'messages',
  HomeItemKey.followUps: 'follow_ups',
  HomeItemKey.overdue: 'overdue',
  HomeItemKey.statements: 'statements',
  HomeItemKey.lateVisits: 'late_visits',
};
