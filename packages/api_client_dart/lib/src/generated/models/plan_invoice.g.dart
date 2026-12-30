// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_invoice.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanInvoice _$PlanInvoiceFromJson(Map<String, dynamic> json) => PlanInvoice(
  balance: Money.fromJson(json['balance'] as Map<String, dynamic>),
  due: Money.fromJson(json['due'] as Map<String, dynamic>),
  id: json['id'] as String,
  issuedAt: json['issuedAt'] == null
      ? null
      : DateTime.parse(json['issuedAt'] as String),
  kind: $enumDecode(_$PlanInvoiceKindEnumMap, json['kind']),
  nextInstallment: json['nextInstallment'] == null
      ? null
      : NextInstallment.fromJson(
          json['nextInstallment'] as Map<String, dynamic>,
        ),
  number: json['number'] as String?,
  paid: Money.fromJson(json['paid'] as Map<String, dynamic>),
  state: $enumDecode(_$InvoiceStateEnumMap, json['state']),
  total: Money.fromJson(json['total'] as Map<String, dynamic>),
);

Map<String, dynamic> _$PlanInvoiceToJson(PlanInvoice instance) =>
    <String, dynamic>{
      'balance': instance.balance,
      'due': instance.due,
      'id': instance.id,
      'issuedAt': instance.issuedAt?.toIso8601String(),
      'kind': instance.kind,
      'nextInstallment': instance.nextInstallment,
      'number': instance.number,
      'paid': instance.paid,
      'state': instance.state,
      'total': instance.total,
    };

const _$PlanInvoiceKindEnumMap = {
  PlanInvoiceKind.visit: 'visit',
  PlanInvoiceKind.agreement: 'agreement',
};

const _$InvoiceStateEnumMap = {
  InvoiceState.draft: 'draft',
  InvoiceState.issued: 'issued',
  InvoiceState.partlyPaid: 'partly_paid',
  InvoiceState.paid: 'paid',
  InvoiceState.voided: 'voided',
};
