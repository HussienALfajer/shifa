// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'receipt_remaining.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReceiptRemaining _$ReceiptRemainingFromJson(Map<String, dynamic> json) =>
    ReceiptRemaining(
      amount: Money.fromJson(json['amount'] as Map<String, dynamic>),
      equivalents: Equivalents.fromJson(
        json['equivalents'] as Map<String, dynamic>,
      ),
    );

Map<String, dynamic> _$ReceiptRemainingToJson(ReceiptRemaining instance) =>
    <String, dynamic>{
      'amount': instance.amount,
      'equivalents': instance.equivalents,
    };
