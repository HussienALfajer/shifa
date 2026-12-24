// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'rx_quantity.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RxQuantity _$RxQuantityFromJson(Map<String, dynamic> json) => RxQuantity(
  computed: json['computed'] as bool,
  value: (json['value'] as num?)?.toInt(),
);

Map<String, dynamic> _$RxQuantityToJson(RxQuantity instance) =>
    <String, dynamic>{'computed': instance.computed, 'value': instance.value};
