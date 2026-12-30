// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'overdue_amount.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OverdueAmount _$OverdueAmountFromJson(Map<String, dynamic> json) =>
    OverdueAmount(
      amount: Money.fromJson(json['amount'] as Map<String, dynamic>),
      since: json['since'] as String,
    );

Map<String, dynamic> _$OverdueAmountToJson(OverdueAmount instance) =>
    <String, dynamic>{'amount': instance.amount, 'since': instance.since};
