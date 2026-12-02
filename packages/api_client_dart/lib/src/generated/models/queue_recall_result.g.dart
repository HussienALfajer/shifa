// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_recall_result.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueRecallResult _$QueueRecallResultFromJson(Map<String, dynamic> json) =>
    QueueRecallResult(
      call: QueueCall.fromJson(json['call'] as Map<String, dynamic>),
      card: QueueCard.fromJson(json['card'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$QueueRecallResultToJson(QueueRecallResult instance) =>
    <String, dynamic>{'call': instance.call, 'card': instance.card};
