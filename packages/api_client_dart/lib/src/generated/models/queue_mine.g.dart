// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_mine.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueMine _$QueueMineFromJson(Map<String, dynamic> json) => QueueMine(
  card: json['card'] == null
      ? null
      : QueueCard.fromJson(json['card'] as Map<String, dynamic>),
  nextOccurrence: json['nextOccurrence'] == null
      ? null
      : QueueNextOccurrence.fromJson(
          json['nextOccurrence'] as Map<String, dynamic>,
        ),
  now: DateTime.parse(json['now'] as String),
  timeZone: json['timeZone'] as String,
);

Map<String, dynamic> _$QueueMineToJson(QueueMine instance) => <String, dynamic>{
  'card': instance.card,
  'nextOccurrence': instance.nextOccurrence,
  'now': instance.now.toIso8601String(),
  'timeZone': instance.timeZone,
};
