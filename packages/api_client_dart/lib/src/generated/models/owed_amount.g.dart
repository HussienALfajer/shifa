// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'owed_amount.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OwedAmount _$OwedAmountFromJson(Map<String, dynamic> json) => OwedAmount(
  amount: Money.fromJson(json['amount'] as Map<String, dynamic>),
  equivalents: Equivalents.fromJson(
    json['equivalents'] as Map<String, dynamic>,
  ),
);

Map<String, dynamic> _$OwedAmountToJson(OwedAmount instance) =>
    <String, dynamic>{
      'amount': instance.amount,
      'equivalents': instance.equivalents,
    };
