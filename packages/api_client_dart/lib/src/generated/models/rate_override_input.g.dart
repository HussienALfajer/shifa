// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'rate_override_input.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RateOverrideInput _$RateOverrideInputFromJson(Map<String, dynamic> json) =>
    RateOverrideInput(
      rate: json['rate'] as String,
      reasonCode: $enumDecode(_$OverrideReasonCodeEnumMap, json['reasonCode']),
    );

Map<String, dynamic> _$RateOverrideInputToJson(RateOverrideInput instance) =>
    <String, dynamic>{'rate': instance.rate, 'reasonCode': instance.reasonCode};

const _$OverrideReasonCodeEnumMap = {
  OverrideReasonCode.marketMoved: 'market_moved',
  OverrideReasonCode.agreed: 'agreed',
  OverrideReasonCode.other: 'other',
};
