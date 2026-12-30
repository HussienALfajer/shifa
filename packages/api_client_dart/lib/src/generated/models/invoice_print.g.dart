// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'invoice_print.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

InvoicePrint _$InvoicePrintFromJson(Map<String, dynamic> json) => InvoicePrint(
  branchName: json['branchName'] as String,
  branding: ReceiptBranding.fromJson(json['branding'] as Map<String, dynamic>),
  clinicName: json['clinicName'] as String,
  copy: json['copy'] == null
      ? null
      : PrintCopy.fromJson(json['copy'] as Map<String, dynamic>),
  doctor: InvoiceDoctor.fromJson(json['doctor'] as Map<String, dynamic>),
  equivalents: Equivalents.fromJson(
    json['equivalents'] as Map<String, dynamic>,
  ),
  issuedAt: json['issuedAt'] == null
      ? null
      : DateTime.parse(json['issuedAt'] as String),
  lines: (json['lines'] as List<dynamic>)
      .map((e) => InvoicePrintLine.fromJson(e as Map<String, dynamic>))
      .toList(),
  number: json['number'] as String?,
  patient: InvoicePatient.fromJson(json['patient'] as Map<String, dynamic>),
  plan: json['plan'] == null
      ? null
      : Plan.fromJson(json['plan'] as Map<String, dynamic>),
  provisionalNumber: (json['provisionalNumber'] as num?)?.toInt(),
  ratesFooter: (json['ratesFooter'] as List<dynamic>)
      .map((e) => RatesFooterItem.fromJson(e as Map<String, dynamic>))
      .toList(),
  reduced: json['reduced'] == null
      ? null
      : Money.fromJson(json['reduced'] as Map<String, dynamic>),
  state: $enumDecode(_$InvoiceStateEnumMap, json['state']),
  sypDisplay: json['sypDisplay'] as bool,
  timeZone: json['timeZone'] as String,
  totals: InvoiceTotals.fromJson(json['totals'] as Map<String, dynamic>),
);

Map<String, dynamic> _$InvoicePrintToJson(InvoicePrint instance) =>
    <String, dynamic>{
      'branchName': instance.branchName,
      'branding': instance.branding,
      'clinicName': instance.clinicName,
      'copy': instance.copy,
      'doctor': instance.doctor,
      'equivalents': instance.equivalents,
      'issuedAt': instance.issuedAt?.toIso8601String(),
      'lines': instance.lines,
      'number': instance.number,
      'patient': instance.patient,
      'plan': instance.plan,
      'provisionalNumber': instance.provisionalNumber,
      'ratesFooter': instance.ratesFooter,
      'reduced': instance.reduced,
      'state': instance.state,
      'sypDisplay': instance.sypDisplay,
      'timeZone': instance.timeZone,
      'totals': instance.totals,
    };

const _$InvoiceStateEnumMap = {
  InvoiceState.draft: 'draft',
  InvoiceState.issued: 'issued',
  InvoiceState.partlyPaid: 'partly_paid',
  InvoiceState.paid: 'paid',
  InvoiceState.voided: 'voided',
};
