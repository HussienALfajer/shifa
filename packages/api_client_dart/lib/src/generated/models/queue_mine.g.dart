// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_mine.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueMine _$QueueMineFromJson(Map<String, dynamic> json) => QueueMine(
  card: json['card'] == null
      ? null
      : QueueCard.fromJson(json['card'] as Map<String, dynamic>),
  newAddendaCount: (json['newAddendaCount'] as num?)?.toInt(),
  nextOccurrence: json['nextOccurrence'] == null
      ? null
      : QueueNextOccurrence.fromJson(
          json['nextOccurrence'] as Map<String, dynamic>,
        ),
  now: DateTime.parse(json['now'] as String),
  timeZone: json['timeZone'] as String,
  unsignedCount: (json['unsignedCount'] as num?)?.toInt(),
);

Map<String, dynamic> _$QueueMineToJson(QueueMine instance) => <String, dynamic>{
  'card': instance.card,
  'newAddendaCount': instance.newAddendaCount,
  'nextOccurrence': instance.nextOccurrence,
  'now': instance.now.toIso8601String(),
  'timeZone': instance.timeZone,
  'unsignedCount': instance.unsignedCount,
};
