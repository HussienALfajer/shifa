// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_call_result.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueCallResult _$QueueCallResultFromJson(Map<String, dynamic> json) =>
    QueueCallResult(
      call: json['call'] == null
          ? null
          : QueueCall.fromJson(json['call'] as Map<String, dynamic>),
      card: QueueCard.fromJson(json['card'] as Map<String, dynamic>),
      done: json['done'] == null
          ? null
          : QueueEntry.fromJson(json['done'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$QueueCallResultToJson(QueueCallResult instance) =>
    <String, dynamic>{
      'call': instance.call,
      'card': instance.card,
      'done': instance.done,
    };
