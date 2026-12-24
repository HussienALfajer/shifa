// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'payout.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Payout _$PayoutFromJson(Map<String, dynamic> json) => Payout(
  amount: Money.fromJson(json['amount'] as Map<String, dynamic>),
  at: DateTime.parse(json['at'] as String),
  baseEquivalent: Money.fromJson(
    json['baseEquivalent'] as Map<String, dynamic>,
  ),
  byName: json['byName'] as String?,
  fraction: Money.fromJson(json['fraction'] as Map<String, dynamic>),
  id: json['id'] as String,
  note: json['note'] as String?,
  rate: json['rate'] as String,
  reversedBy: json['reversedBy'] as String?,
  reverses: json['reverses'] as String?,
  sessionId: json['sessionId'] as String?,
  source: $enumDecode(_$PayoutSourceEnumMap, json['source']),
);

Map<String, dynamic> _$PayoutToJson(Payout instance) => <String, dynamic>{
  'amount': instance.amount,
  'at': instance.at.toIso8601String(),
  'baseEquivalent': instance.baseEquivalent,
  'byName': instance.byName,
  'fraction': instance.fraction,
  'id': instance.id,
  'note': instance.note,
  'rate': instance.rate,
  'reversedBy': instance.reversedBy,
  'reverses': instance.reverses,
  'sessionId': instance.sessionId,
  'source': instance.source,
};

const _$PayoutSourceEnumMap = {
  PayoutSource.drawer: 'drawer',
  PayoutSource.outside: 'outside',
};
