// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'reply_handled.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReplyHandled _$ReplyHandledFromJson(Map<String, dynamic> json) => ReplyHandled(
  at: DateTime.parse(json['at'] as String),
  byName: json['byName'] as String?,
  outcome: $enumDecode(_$ReplyOutcomeEnumMap, json['outcome']),
);

Map<String, dynamic> _$ReplyHandledToJson(ReplyHandled instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'byName': instance.byName,
      'outcome': instance.outcome,
    };

const _$ReplyOutcomeEnumMap = {
  ReplyOutcome.cancelled: 'cancelled',
  ReplyOutcome.confirmed: 'confirmed',
  ReplyOutcome.kept: 'kept',
  ReplyOutcome.seen: 'seen',
  ReplyOutcome.moved: 'moved',
  ReplyOutcome.arrived: 'arrived',
  ReplyOutcome.ended: 'ended',
};
