// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'rate_history.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RateHistory _$RateHistoryFromJson(Map<String, dynamic> json) => RateHistory(
  current: json['current'] == null
      ? null
      : BillingRate.fromJson(json['current'] as Map<String, dynamic>),
  items: (json['items'] as List<dynamic>)
      .map((e) => BillingRate.fromJson(e as Map<String, dynamic>))
      .toList(),
  nextCursor: json['nextCursor'] as String?,
  total: (json['total'] as num).toInt(),
);

Map<String, dynamic> _$RateHistoryToJson(RateHistory instance) =>
    <String, dynamic>{
      'current': instance.current,
      'items': instance.items,
      'nextCursor': instance.nextCursor,
      'total': instance.total,
    };
