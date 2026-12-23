// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'rx_quantity_input.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RxQuantityInput _$RxQuantityInputFromJson(Map<String, dynamic> json) =>
    RxQuantityInput(
      computed: json['computed'] as bool,
      value: (json['value'] as num?)?.toInt(),
    );

Map<String, dynamic> _$RxQuantityInputToJson(RxQuantityInput instance) =>
    <String, dynamic>{'computed': instance.computed, 'value': instance.value};
