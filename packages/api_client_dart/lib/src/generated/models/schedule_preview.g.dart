// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'schedule_preview.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SchedulePreview _$SchedulePreviewFromJson(Map<String, dynamic> json) =>
    SchedulePreview(
      affectedCount: (json['affectedCount'] as num).toInt(),
      firstDates: (json['firstDates'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
    );

Map<String, dynamic> _$SchedulePreviewToJson(SchedulePreview instance) =>
    <String, dynamic>{
      'affectedCount': instance.affectedCount,
      'firstDates': instance.firstDates,
    };
