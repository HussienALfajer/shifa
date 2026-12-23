// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'timeline_item.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TimelineItem _$TimelineItemFromJson(Map<String, dynamic> json) => TimelineItem(
  at: DateTime.parse(json['at'] as String),
  kind: $enumDecode(_$TimelineItemKindEnumMap, json['kind']),
  visit: json['visit'] == null
      ? null
      : ChartVisit.fromJson(json['visit'] as Map<String, dynamic>),
);

Map<String, dynamic> _$TimelineItemToJson(TimelineItem instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'kind': instance.kind,
      'visit': instance.visit,
    };

const _$TimelineItemKindEnumMap = {
  TimelineItemKind.visit: 'visit',
  TimelineItemKind.attachment: 'attachment',
};
