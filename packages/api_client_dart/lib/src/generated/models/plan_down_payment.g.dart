// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_down_payment.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanDownPayment _$PlanDownPaymentFromJson(Map<String, dynamic> json) =>
    PlanDownPayment(
      amount: Money.fromJson(json['amount'] as Map<String, dynamic>),
      paidReceiptId: json['paidReceiptId'] as String?,
    );

Map<String, dynamic> _$PlanDownPaymentToJson(PlanDownPayment instance) =>
    <String, dynamic>{
      'amount': instance.amount,
      'paidReceiptId': instance.paidReceiptId,
    };
