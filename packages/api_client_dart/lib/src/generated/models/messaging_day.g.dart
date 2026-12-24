// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'messaging_day.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MessagingDay _$MessagingDayFromJson(Map<String, dynamic> json) => MessagingDay(
  date: DateTime.parse(json['date'] as String),
  failed: (json['failed'] as num).toInt(),
  sent: (json['sent'] as num).toInt(),
);

Map<String, dynamic> _$MessagingDayToJson(MessagingDay instance) =>
    <String, dynamic>{
      'date': instance.date.toIso8601String(),
      'failed': instance.failed,
      'sent': instance.sent,
    };
