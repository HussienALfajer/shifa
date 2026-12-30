// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'statement_adjustment.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StatementAdjustment _$StatementAdjustmentFromJson(Map<String, dynamic> json) =>
    StatementAdjustment(
      amount: Money.fromJson(json['amount'] as Map<String, dynamic>),
      causeKey: $enumDecode(_$StatementCauseEnumMap, json['causeKey']),
      invoiceId: json['invoiceId'] as String,
      month: json['month'] as StatementMonth,
      onValue: json['on'] as String,
      patientName: json['patientName'] as String?,
      service: json['service'] as String,
    );

Map<String, dynamic> _$StatementAdjustmentToJson(
  StatementAdjustment instance,
) => <String, dynamic>{
  'amount': instance.amount,
  'causeKey': instance.causeKey,
  'invoiceId': instance.invoiceId,
  'month': instance.month,
  'on': instance.onValue,
  'patientName': instance.patientName,
  'service': instance.service,
};

const _$StatementCauseEnumMap = {
  StatementCause.refund: 'refund',
  StatementCause.lateReceipt: 'late_receipt',
  StatementCause.labCost: 'lab_cost',
  StatementCause.reduction: 'reduction',
};
