// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_release.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanRelease _$PlanReleaseFromJson(Map<String, dynamic> json) => PlanRelease(
  account: $enumDecode(_$PatientAppAccountEnumMap, json['account']),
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
  sentOffer: json['sentOffer'] as DocumentNumber?,
  state: $enumDecode(_$ReleaseStateEnumMap, json['state']),
  version: (json['version'] as num).toInt(),
);

Map<String, dynamic> _$PlanReleaseToJson(PlanRelease instance) =>
    <String, dynamic>{
      'account': instance.account,
      'allowed': instance.allowed,
      'at': instance.at?.toIso8601String(),
      'byName': instance.byName,
      'earlierOpenedAt': instance.earlierOpenedAt?.toIso8601String(),
      'how': instance.how,
      'openedAt': instance.openedAt?.toIso8601String(),
      'sentOffer': instance.sentOffer,
      'state': instance.state,
      'version': instance.version,
    };

const _$PatientAppAccountEnumMap = {
  PatientAppAccount.none: 'none',
  PatientAppAccount.linked: 'linked',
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
