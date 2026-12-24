// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_today.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueToday _$QueueTodayFromJson(Map<String, dynamic> json) => QueueToday(
  cards: (json['cards'] as List<dynamic>)
      .map((e) => QueueCard.fromJson(e as Map<String, dynamic>))
      .toList(),
  date: json['date'] as String,
  hasShiftsToday: json['hasShiftsToday'] as bool,
  now: DateTime.parse(json['now'] as String),
  screens: (json['screens'] as List<dynamic>)
      .map((e) => QueueScreenStatus.fromJson(e as Map<String, dynamic>))
      .toList(),
  summary: QueueSummary.fromJson(json['summary'] as Map<String, dynamic>),
  ticketLabel: $enumDecode(_$QueueTicketLabelEnumMap, json['ticketLabel']),
  timeZone: json['timeZone'] as String,
  voice: QueueTodayVoice.fromJson(json['voice'] as Map<String, dynamic>),
);

Map<String, dynamic> _$QueueTodayToJson(QueueToday instance) =>
    <String, dynamic>{
      'cards': instance.cards,
      'date': instance.date,
      'hasShiftsToday': instance.hasShiftsToday,
      'now': instance.now.toIso8601String(),
      'screens': instance.screens,
      'summary': instance.summary,
      'ticketLabel': instance.ticketLabel,
      'timeZone': instance.timeZone,
      'voice': instance.voice,
    };

const _$QueueTicketLabelEnumMap = {
  QueueTicketLabel.doctorAndRoom: 'doctor_and_room',
  QueueTicketLabel.room: 'room',
};
