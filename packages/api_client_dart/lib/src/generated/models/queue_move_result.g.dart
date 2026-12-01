// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_move_result.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueMoveResult _$QueueMoveResultFromJson(Map<String, dynamic> json) =>
    QueueMoveResult(
      card: QueueCard.fromJson(json['card'] as Map<String, dynamic>),
      entry: QueueEntry.fromJson(json['entry'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$QueueMoveResultToJson(QueueMoveResult instance) =>
    <String, dynamic>{'card': instance.card, 'entry': instance.entry};
