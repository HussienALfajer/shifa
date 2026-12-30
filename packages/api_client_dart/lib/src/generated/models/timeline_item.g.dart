// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'timeline_item.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TimelineItem _$TimelineItemFromJson(Map<String, dynamic> json) => TimelineItem(
  at: DateTime.parse(json['at'] as String),
  attachment: json['attachment'] == null
      ? null
      : AttachmentSummary.fromJson(json['attachment'] as Map<String, dynamic>),
  consent: json['consent'] == null
      ? null
      : ConsentBrief.fromJson(json['consent'] as Map<String, dynamic>),
  document: json['document'] == null
      ? null
      : DocumentHead.fromJson(json['document'] as Map<String, dynamic>),
  drugs: (json['drugs'] as List<dynamic>).map((e) => e as String).toList(),
  kind: $enumDecode(_$TimelineItemKindEnumMap, json['kind']),
  visit: json['visit'] == null
      ? null
      : ChartVisit.fromJson(json['visit'] as Map<String, dynamic>),
);

Map<String, dynamic> _$TimelineItemToJson(TimelineItem instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'attachment': instance.attachment,
      'consent': instance.consent,
      'document': instance.document,
      'drugs': instance.drugs,
      'kind': instance.kind,
      'visit': instance.visit,
    };

const _$TimelineItemKindEnumMap = {
  TimelineItemKind.visit: 'visit',
  TimelineItemKind.attachment: 'attachment',
  TimelineItemKind.document: 'document',
  TimelineItemKind.consent: 'consent',
};
