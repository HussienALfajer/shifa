// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_arrive_result.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueArriveResult _$QueueArriveResultFromJson(Map<String, dynamic> json) =>
    QueueArriveResult(
      card: QueueCard.fromJson(json['card'] as Map<String, dynamic>),
      entry: QueueEntry.fromJson(json['entry'] as Map<String, dynamic>),
      ticket: Ticket.fromJson(json['ticket'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$QueueArriveResultToJson(QueueArriveResult instance) =>
    <String, dynamic>{
      'card': instance.card,
      'entry': instance.entry,
      'ticket': instance.ticket,
    };
