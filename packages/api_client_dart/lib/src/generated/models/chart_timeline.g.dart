// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'chart_timeline.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ChartTimeline _$ChartTimelineFromJson(Map<String, dynamic> json) =>
    ChartTimeline(
      doctors: (json['doctors'] as List<dynamic>)
          .map((e) => TimelineDoctor.fromJson(e as Map<String, dynamic>))
          .toList(),
      items: (json['items'] as List<dynamic>)
          .map((e) => TimelineItem.fromJson(e as Map<String, dynamic>))
          .toList(),
      next: json['next'] as String?,
    );

Map<String, dynamic> _$ChartTimelineToJson(ChartTimeline instance) =>
    <String, dynamic>{
      'doctors': instance.doctors,
      'items': instance.items,
      'next': instance.next,
    };
