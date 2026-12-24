// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'seen_safety.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SeenSafety _$SeenSafetyFromJson(Map<String, dynamic> json) => SeenSafety(
  allergies: (json['allergies'] as List<dynamic>)
      .map((e) => SeenAllergy.fromJson(e as Map<String, dynamic>))
      .toList(),
  state: $enumDecode(_$SafetyStateEnumMap, json['state']),
);

Map<String, dynamic> _$SeenSafetyToJson(SeenSafety instance) =>
    <String, dynamic>{'allergies': instance.allergies, 'state': instance.state};

const _$SafetyStateEnumMap = {
  SafetyState.clear: 'clear',
  SafetyState.match: 'match',
  SafetyState.related: 'related',
  SafetyState.unchecked: 'unchecked',
};
