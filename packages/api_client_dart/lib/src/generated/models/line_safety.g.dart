// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'line_safety.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

LineSafety _$LineSafetyFromJson(Map<String, dynamic> json) => LineSafety(
  acknowledgement: json['acknowledgement'] == null
      ? null
      : Acknowledgement.fromJson(
          json['acknowledgement'] as Map<String, dynamic>,
        ),
  allergies: (json['allergies'] as List<dynamic>)
      .map((e) => SafetyAllergy.fromJson(e as Map<String, dynamic>))
      .toList(),
  cause: $enumDecodeNullable(_$UncheckedCauseEnumMap, json['cause']),
  state: $enumDecode(_$SafetyStateEnumMap, json['state']),
);

Map<String, dynamic> _$LineSafetyToJson(LineSafety instance) =>
    <String, dynamic>{
      'acknowledgement': instance.acknowledgement,
      'allergies': instance.allergies,
      'cause': instance.cause,
      'state': instance.state,
    };

const _$UncheckedCauseEnumMap = {
  UncheckedCause.freeText: 'free_text',
  UncheckedCause.noGroup: 'no_group',
  UncheckedCause.allergyNotRecorded: 'allergy_not_recorded',
  UncheckedCause.listHidden: 'list_hidden',
  UncheckedCause.unknownAgent: 'unknown_agent',
};

const _$SafetyStateEnumMap = {
  SafetyState.clear: 'clear',
  SafetyState.match: 'match',
  SafetyState.related: 'related',
  SafetyState.unchecked: 'unchecked',
};
