// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'health_answer_input.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

HealthAnswerInput _$HealthAnswerInputFromJson(Map<String, dynamic> json) =>
    HealthAnswerInput(
      items: (json['items'] as List<dynamic>).map((e) => e as String).toList(),
      says: $enumDecode(_$HealthSaysEnumMap, json['says']),
    );

Map<String, dynamic> _$HealthAnswerInputToJson(HealthAnswerInput instance) =>
    <String, dynamic>{'items': instance.items, 'says': instance.says};

const _$HealthSaysEnumMap = {
  HealthSays.none: 'none',
  HealthSays.unknown: 'unknown',
  HealthSays.items: 'items',
};
