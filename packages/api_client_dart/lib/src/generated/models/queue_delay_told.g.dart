// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_delay_told.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueDelayTold _$QueueDelayToldFromJson(Map<String, dynamic> json) =>
    QueueDelayTold(
      call: (json['call'] as num).toInt(),
      manual: (json['manual'] as num).toInt(),
      sent: (json['sent'] as num).toInt(),
      total: (json['total'] as num).toInt(),
    );

Map<String, dynamic> _$QueueDelayToldToJson(QueueDelayTold instance) =>
    <String, dynamic>{
      'call': instance.call,
      'manual': instance.manual,
      'sent': instance.sent,
      'total': instance.total,
    };
