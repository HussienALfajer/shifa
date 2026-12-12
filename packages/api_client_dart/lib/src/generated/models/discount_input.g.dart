// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'discount_input.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DiscountInput _$DiscountInputFromJson(Map<String, dynamic> json) =>
    DiscountInput(
      kind: $enumDecode(_$DiscountKindEnumMap, json['kind']),
      value: json['value'] as String,
    );

Map<String, dynamic> _$DiscountInputToJson(DiscountInput instance) =>
    <String, dynamic>{'kind': instance.kind, 'value': instance.value};

const _$DiscountKindEnumMap = {
  DiscountKind.amount: 'amount',
  DiscountKind.percent: 'percent',
};
