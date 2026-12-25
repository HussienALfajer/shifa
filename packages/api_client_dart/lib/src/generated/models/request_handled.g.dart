// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'request_handled.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RequestHandled _$RequestHandledFromJson(Map<String, dynamic> json) =>
    RequestHandled(
      at: DateTime.parse(json['at'] as String),
      byName: json['byName'] as String?,
      outcome: $enumDecode(_$RequestOutcomeEnumMap, json['outcome']),
    );

Map<String, dynamic> _$RequestHandledToJson(RequestHandled instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'byName': instance.byName,
      'outcome': instance.outcome,
    };

const _$RequestOutcomeEnumMap = {
  RequestOutcome.accepted: 'accepted',
  RequestOutcome.declined: 'declined',
  RequestOutcome.cancelled: 'cancelled',
};
