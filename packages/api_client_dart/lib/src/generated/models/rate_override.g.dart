// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'rate_override.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RateOverride _$RateOverrideFromJson(Map<String, dynamic> json) => RateOverride(
  rate: json['rate'] as String,
  reasonCode: $enumDecode(_$OverrideReasonCodeEnumMap, json['reasonCode']),
);

Map<String, dynamic> _$RateOverrideToJson(RateOverride instance) =>
    <String, dynamic>{'rate': instance.rate, 'reasonCode': instance.reasonCode};

const _$OverrideReasonCodeEnumMap = {
  OverrideReasonCode.marketMoved: 'market_moved',
  OverrideReasonCode.agreed: 'agreed',
  OverrideReasonCode.other: 'other',
};
