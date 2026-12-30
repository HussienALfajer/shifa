// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'invoice.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Invoice _$InvoiceFromJson(Map<String, dynamic> json) => Invoice(
  appointmentId: json['appointmentId'] as String?,
  branchId: json['branchId'] as String,
  createdAt: DateTime.parse(json['createdAt'] as String),
  currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
  currencyLocked: json['currencyLocked'] as bool,
  discount: json['discount'] == null
      ? null
      : InvoiceDiscount.fromJson(json['discount'] as Map<String, dynamic>),
  discountReasonCode: $enumDecodeNullable(
    _$DiscountReasonCodeEnumMap,
    json['discountReasonCode'],
  ),
  doctor: InvoiceDoctor.fromJson(json['doctor'] as Map<String, dynamic>),
  due: Money.fromJson(json['due'] as Map<String, dynamic>),
  equivalents: Equivalents.fromJson(
    json['equivalents'] as Map<String, dynamic>,
  ),
  id: json['id'] as String,
  issuedAt: json['issuedAt'] == null
      ? null
      : DateTime.parse(json['issuedAt'] as String),
  issuedByName: json['issuedByName'] as String?,
  lines: (json['lines'] as List<dynamic>)
      .map((e) => InvoiceLine.fromJson(e as Map<String, dynamic>))
      .toList(),
  lockReason: $enumDecodeNullable(
    _$CurrencyLockReasonEnumMap,
    json['lockReason'],
  ),
  number: json['number'] as String?,
  openBalanceElsewhere: (json['openBalanceElsewhere'] as List<dynamic>)
      .map((e) => OpenInvoiceRef.fromJson(e as Map<String, dynamic>))
      .toList(),
  patient: InvoicePatient.fromJson(json['patient'] as Map<String, dynamic>),
  patientCredit: json['patientCredit'] == null
      ? null
      : Money.fromJson(json['patientCredit'] as Map<String, dynamic>),
  payments: (json['payments'] as List<dynamic>)
      .map((e) => InvoicePayment.fromJson(e as Map<String, dynamic>))
      .toList(),
  plan: json['plan'] == null
      ? null
      : Plan.fromJson(json['plan'] as Map<String, dynamic>),
  planName: json['planName'] as String?,
  provisionalNumber: (json['provisionalNumber'] as num?)?.toInt(),
  reductions: (json['reductions'] as List<dynamic>)
      .map((e) => InvoiceReduction.fromJson(e as Map<String, dynamic>))
      .toList(),
  replacesId: json['replacesId'] as String?,
  state: $enumDecode(_$InvoiceStateEnumMap, json['state']),
  totals: InvoiceTotals.fromJson(json['totals'] as Map<String, dynamic>),
  version: (json['version'] as num).toInt(),
  voided: json['voided'] == null
      ? null
      : InvoiceVoided.fromJson(json['voided'] as Map<String, dynamic>),
);

Map<String, dynamic> _$InvoiceToJson(Invoice instance) => <String, dynamic>{
  'appointmentId': instance.appointmentId,
  'branchId': instance.branchId,
  'createdAt': instance.createdAt.toIso8601String(),
  'currency': instance.currency,
  'currencyLocked': instance.currencyLocked,
  'discount': instance.discount,
  'discountReasonCode': instance.discountReasonCode,
  'doctor': instance.doctor,
  'due': instance.due,
  'equivalents': instance.equivalents,
  'id': instance.id,
  'issuedAt': instance.issuedAt?.toIso8601String(),
  'issuedByName': instance.issuedByName,
  'lines': instance.lines,
  'lockReason': instance.lockReason,
  'number': instance.number,
  'openBalanceElsewhere': instance.openBalanceElsewhere,
  'patient': instance.patient,
  'patientCredit': instance.patientCredit,
  'payments': instance.payments,
  'plan': instance.plan,
  'planName': instance.planName,
  'provisionalNumber': instance.provisionalNumber,
  'reductions': instance.reductions,
  'replacesId': instance.replacesId,
  'state': instance.state,
  'totals': instance.totals,
  'version': instance.version,
  'voided': instance.voided,
};

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};

const _$DiscountReasonCodeEnumMap = {
  DiscountReasonCode.humanitarian: 'humanitarian',
  DiscountReasonCode.relativeOrStaff: 'relative_or_staff',
  DiscountReasonCode.priceCorrection: 'price_correction',
  DiscountReasonCode.other: 'other',
};

const _$CurrencyLockReasonEnumMap = {
  CurrencyLockReason.payment: 'payment',
  CurrencyLockReason.deposit: 'deposit',
};

const _$InvoiceStateEnumMap = {
  InvoiceState.draft: 'draft',
  InvoiceState.issued: 'issued',
  InvoiceState.partlyPaid: 'partly_paid',
  InvoiceState.paid: 'paid',
  InvoiceState.voided: 'voided',
};
