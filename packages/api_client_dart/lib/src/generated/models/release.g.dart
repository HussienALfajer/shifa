// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'release.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Release _$ReleaseFromJson(Map<String, dynamic> json) => Release(
  allowed: (json['allowed'] as List<dynamic>)
      .map((e) => $enumDecode(_$ReleaseActionEnumMap, e))
      .toList(),
  at: json['at'] == null ? null : DateTime.parse(json['at'] as String),
  byName: json['byName'] as String?,
  earlierOpenedAt: json['earlierOpenedAt'] == null
      ? null
      : DateTime.parse(json['earlierOpenedAt'] as String),
  how: $enumDecodeNullable(_$ReleaseHowEnumMap, json['how']),
  openedAt: json['openedAt'] == null
      ? null
      : DateTime.parse(json['openedAt'] as String),
  state: $enumDecode(_$ReleaseStateEnumMap, json['state']),
  version: (json['version'] as num).toInt(),
);

Map<String, dynamic> _$ReleaseToJson(Release instance) => <String, dynamic>{
  'allowed': instance.allowed,
  'at': instance.at?.toIso8601String(),
  'byName': instance.byName,
  'earlierOpenedAt': instance.earlierOpenedAt?.toIso8601String(),
  'how': instance.how,
  'openedAt': instance.openedAt?.toIso8601String(),
  'state': instance.state,
  'version': instance.version,
};

const _$ReleaseActionEnumMap = {
  ReleaseAction.valueShow: 'show',
  ReleaseAction.valueHide: 'hide',
  ReleaseAction.edit: 'edit',
};

const _$ReleaseHowEnumMap = {
  ReleaseHow.byItself: 'by_itself',
  ReleaseHow.byDoctor: 'by_doctor',
};

const _$ReleaseStateEnumMap = {
  ReleaseState.hidden: 'hidden',
  ReleaseState.waitingAccount: 'waiting_account',
  ReleaseState.shown: 'shown',
  ReleaseState.withdrawn: 'withdrawn',
};
