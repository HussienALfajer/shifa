// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'health_answer.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

HealthAnswer _$HealthAnswerFromJson(Map<String, dynamic> json) => HealthAnswer(
  items: (json['items'] as List<dynamic>).map((e) => e as String).toList(),
  says: $enumDecode(_$HealthSaysEnumMap, json['says']),
);

Map<String, dynamic> _$HealthAnswerToJson(HealthAnswer instance) =>
    <String, dynamic>{'items': instance.items, 'says': instance.says};

const _$HealthSaysEnumMap = {
  HealthSays.none: 'none',
  HealthSays.unknown: 'unknown',
  HealthSays.items: 'items',
};
