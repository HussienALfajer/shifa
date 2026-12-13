// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'next_installment.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NextInstallment _$NextInstallmentFromJson(Map<String, dynamic> json) =>
    NextInstallment(
      amount: Money.fromJson(json['amount'] as Map<String, dynamic>),
      dueDate: json['dueDate'] as String,
      invoiceId: json['invoiceId'] as String,
      overdueDays: (json['overdueDays'] as num).toInt(),
      state: $enumDecode(_$InstallmentStateEnumMap, json['state']),
    );

Map<String, dynamic> _$NextInstallmentToJson(NextInstallment instance) =>
    <String, dynamic>{
      'amount': instance.amount,
      'dueDate': instance.dueDate,
      'invoiceId': instance.invoiceId,
      'overdueDays': instance.overdueDays,
      'state': instance.state,
    };

const _$InstallmentStateEnumMap = {
  InstallmentState.paid: 'paid',
  InstallmentState.due: 'due',
  InstallmentState.overdue: 'overdue',
  InstallmentState.upcoming: 'upcoming',
};
