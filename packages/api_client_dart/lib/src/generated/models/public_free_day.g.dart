// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'public_free_day.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PublicFreeDay _$PublicFreeDayFromJson(Map<String, dynamic> json) =>
    PublicFreeDay(
      closed: json['closed'] as bool,
      date: json['date'] as PublicDay,
      queues: (json['queues'] as List<dynamic>)
          .map((e) => PublicQueue.fromJson(e as Map<String, dynamic>))
          .toList(),
      times: (json['times'] as List<dynamic>)
          .map((e) => DateTime.parse(e as String))
          .toList(),
    );

Map<String, dynamic> _$PublicFreeDayToJson(PublicFreeDay instance) =>
    <String, dynamic>{
      'closed': instance.closed,
      'date': instance.date,
      'queues': instance.queues,
      'times': instance.times.map((e) => e.toIso8601String()).toList(),
    };
