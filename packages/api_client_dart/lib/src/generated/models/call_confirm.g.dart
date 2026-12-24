// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'call_confirm.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CallConfirm _$CallConfirmFromJson(Map<String, dynamic> json) => CallConfirm(
  cause: $enumDecodeNullable(_$CallConfirmCauseEnumMap, json['cause']),
  confirmBy: DateTime.parse(json['confirmBy'] as String),
  results: (json['results'] as List<dynamic>)
      .map((e) => CallResult.fromJson(e as Map<String, dynamic>))
      .toList(),
  state: $enumDecode(_$CallConfirmStateEnumMap, json['state']),
);

Map<String, dynamic> _$CallConfirmToJson(CallConfirm instance) =>
    <String, dynamic>{
      'cause': instance.cause,
      'confirmBy': instance.confirmBy.toIso8601String(),
      'results': instance.results,
      'state': instance.state,
    };

const _$CallConfirmCauseEnumMap = {
  CallConfirmCause.offline: 'offline',
  CallConfirmCause.blocked: 'blocked',
  CallConfirmCause.noAnswer: 'no_answer',
};

const _$CallConfirmStateEnumMap = {
  CallConfirmState.waiting: 'waiting',
  CallConfirmState.heard: 'heard',
  CallConfirmState.unconfirmed: 'unconfirmed',
  CallConfirmState.notExpected: 'not_expected',
};
