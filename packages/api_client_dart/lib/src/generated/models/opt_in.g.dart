// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'opt_in.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OptIn _$OptInFromJson(Map<String, dynamic> json) => OptIn(
  charts: (json['charts'] as num).toInt(),
  phoneVerifiedAt: json['phoneVerifiedAt'] == null
      ? null
      : DateTime.parse(json['phoneVerifiedAt'] as String),
  since: json['since'] == null ? null : DateTime.parse(json['since'] as String),
  state: $enumDecode(_$OptInStateEnumMap, json['state']),
);

Map<String, dynamic> _$OptInToJson(OptIn instance) => <String, dynamic>{
  'charts': instance.charts,
  'phoneVerifiedAt': instance.phoneVerifiedAt?.toIso8601String(),
  'since': instance.since?.toIso8601String(),
  'state': instance.state,
};

const _$OptInStateEnumMap = {
  OptInState.valueOn: 'on',
  OptInState.never: 'never',
  OptInState.stopped: 'stopped',
};
