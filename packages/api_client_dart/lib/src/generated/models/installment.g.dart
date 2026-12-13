// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'installment.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Installment _$InstallmentFromJson(Map<String, dynamic> json) => Installment(
  amount: Money.fromJson(json['amount'] as Map<String, dynamic>),
  dueDate: json['dueDate'] as String,
  id: json['id'] as String,
  overdueDays: (json['overdueDays'] as num).toInt(),
  paid: Money.fromJson(json['paid'] as Map<String, dynamic>),
  state: $enumDecode(_$InstallmentStateEnumMap, json['state']),
);

Map<String, dynamic> _$InstallmentToJson(Installment instance) =>
    <String, dynamic>{
      'amount': instance.amount,
      'dueDate': instance.dueDate,
      'id': instance.id,
      'overdueDays': instance.overdueDays,
      'paid': instance.paid,
      'state': instance.state,
    };

const _$InstallmentStateEnumMap = {
  InstallmentState.paid: 'paid',
  InstallmentState.due: 'due',
  InstallmentState.overdue: 'overdue',
  InstallmentState.upcoming: 'upcoming',
};
