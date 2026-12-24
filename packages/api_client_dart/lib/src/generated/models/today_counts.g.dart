// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'today_counts.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TodayCounts _$TodayCountsFromJson(Map<String, dynamic> json) => TodayCounts(
  all: (json['all'] as num).toInt(),
  cancelled: (json['cancelled'] as num).toInt(),
  printed: (json['printed'] as num).toInt(),
  waiting: (json['waiting'] as num).toInt(),
);

Map<String, dynamic> _$TodayCountsToJson(TodayCounts instance) =>
    <String, dynamic>{
      'all': instance.all,
      'cancelled': instance.cancelled,
      'printed': instance.printed,
      'waiting': instance.waiting,
    };
