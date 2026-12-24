// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_delay_result.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueDelayResult _$QueueDelayResultFromJson(Map<String, dynamic> json) =>
    QueueDelayResult(
      affectedCount: (json['affectedCount'] as num).toInt(),
      card: QueueCard.fromJson(json['card'] as Map<String, dynamic>),
      told: json['told'] == null
          ? null
          : DelayTold.fromJson(json['told'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$QueueDelayResultToJson(QueueDelayResult instance) =>
    <String, dynamic>{
      'affectedCount': instance.affectedCount,
      'card': instance.card,
      'told': instance.told,
    };
