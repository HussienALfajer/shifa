// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'found_safety.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FoundSafety _$FoundSafetyFromJson(Map<String, dynamic> json) => FoundSafety(
  cause: $enumDecodeNullable(_$UncheckedCauseEnumMap, json['cause']),
  state: $enumDecode(_$SafetyStateEnumMap, json['state']),
);

Map<String, dynamic> _$FoundSafetyToJson(FoundSafety instance) =>
    <String, dynamic>{'cause': instance.cause, 'state': instance.state};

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
