// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'allocation_input.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AllocationInput _$AllocationInputFromJson(Map<String, dynamic> json) =>
    AllocationInput(
      amount: json['amount'] as AmountMinor,
      invoiceId: json['invoiceId'] as String,
      lineId: json['lineId'] as String,
    );

Map<String, dynamic> _$AllocationInputToJson(AllocationInput instance) =>
    <String, dynamic>{
      'amount': instance.amount,
      'invoiceId': instance.invoiceId,
      'lineId': instance.lineId,
    };
