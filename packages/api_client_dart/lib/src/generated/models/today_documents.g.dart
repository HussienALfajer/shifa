// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'today_documents.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TodayDocuments _$TodayDocumentsFromJson(Map<String, dynamic> json) =>
    TodayDocuments(
      counts: TodayCounts.fromJson(json['counts'] as Map<String, dynamic>),
      doctors: (json['doctors'] as List<dynamic>)
          .map((e) => TodayDoctor.fromJson(e as Map<String, dynamic>))
          .toList(),
      items: (json['items'] as List<dynamic>)
          .map((e) => TodayDocument.fromJson(e as Map<String, dynamic>))
          .toList(),
      timeZone: json['timeZone'] as String,
    );

Map<String, dynamic> _$TodayDocumentsToJson(TodayDocuments instance) =>
    <String, dynamic>{
      'counts': instance.counts,
      'doctors': instance.doctors,
      'items': instance.items,
      'timeZone': instance.timeZone,
    };
