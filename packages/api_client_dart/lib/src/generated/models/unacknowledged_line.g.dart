// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'unacknowledged_line.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UnacknowledgedLine _$UnacknowledgedLineFromJson(Map<String, dynamic> json) =>
    UnacknowledgedLine(
      allergies: (json['allergies'] as List<dynamic>)
          .map((e) => SafetyAllergy.fromJson(e as Map<String, dynamic>))
          .toList(),
      lineId: json['lineId'] as String,
      state: $enumDecode(_$SafetyStateEnumMap, json['state']),
    );

Map<String, dynamic> _$UnacknowledgedLineToJson(UnacknowledgedLine instance) =>
    <String, dynamic>{
      'allergies': instance.allergies,
      'lineId': instance.lineId,
      'state': instance.state,
    };

const _$SafetyStateEnumMap = {
  SafetyState.clear: 'clear',
  SafetyState.match: 'match',
  SafetyState.related: 'related',
  SafetyState.unchecked: 'unchecked',
};
