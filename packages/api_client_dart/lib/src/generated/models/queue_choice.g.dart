// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_choice.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueChoice _$QueueChoiceFromJson(Map<String, dynamic> json) => QueueChoice(
  date: json['date'] as String,
  shiftId: json['shiftId'] as WallTime,
);

Map<String, dynamic> _$QueueChoiceToJson(QueueChoice instance) =>
    <String, dynamic>{'date': instance.date, 'shiftId': instance.shiftId};
