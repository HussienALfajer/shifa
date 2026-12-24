// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'last_weight.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

LastWeight _$LastWeightFromJson(Map<String, dynamic> json) => LastWeight(
  takenAt: DateTime.parse(json['takenAt'] as String),
  value: json['value'] as String,
);

Map<String, dynamic> _$LastWeightToJson(LastWeight instance) =>
    <String, dynamic>{
      'takenAt': instance.takenAt.toIso8601String(),
      'value': instance.value,
    };
