// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'enter_rate_result.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

EnterRateResult _$EnterRateResultFromJson(Map<String, dynamic> json) =>
    EnterRateResult(
      now: json['now'] == null
          ? null
          : RatesNow.fromJson(json['now'] as Map<String, dynamic>),
      rate: BillingRate.fromJson(json['rate'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$EnterRateResultToJson(EnterRateResult instance) =>
    <String, dynamic>{'now': instance.now, 'rate': instance.rate};
