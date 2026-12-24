// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'receipt_print.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReceiptPrint _$ReceiptPrintFromJson(Map<String, dynamic> json) => ReceiptPrint(
  at: DateTime.parse(json['at'] as String),
  branchName: json['branchName'] as String,
  branding: ReceiptBranding.fromJson(json['branding'] as Map<String, dynamic>),
  cashierName: json['cashierName'] as String?,
  change: (json['change'] as List<dynamic>)
      .map((e) => ReceiptPrintLine.fromJson(e as Map<String, dynamic>))
      .toList(),
  clinicName: json['clinicName'] as String,
  copy: json['copy'] == null
      ? null
      : PrintCopy.fromJson(json['copy'] as Map<String, dynamic>),
  credit: json['credit'] == null
      ? null
      : Money.fromJson(json['credit'] as Map<String, dynamic>),
  invoiceNumbers: (json['invoiceNumbers'] as List<dynamic>)
      .map((e) => e as String)
      .toList(),
  items: (json['items'] as List<dynamic>)
      .map((e) => ReceiptPrintItem.fromJson(e as Map<String, dynamic>))
      .toList(),
  nextInstallment: json['nextInstallment'] == null
      ? null
      : NextInstallment.fromJson(
          json['nextInstallment'] as Map<String, dynamic>,
        ),
  number: json['number'] as String?,
  offline: json['offline'] == null
      ? null
      : ReceiptPrintOffline.fromJson(json['offline'] as Map<String, dynamic>),
  optIn: json['optIn'] == null
      ? null
      : OptInInvite.fromJson(json['optIn'] as Map<String, dynamic>),
  patient: InvoicePatient.fromJson(json['patient'] as Map<String, dynamic>),
  provisionalNumber: (json['provisionalNumber'] as num?)?.toInt(),
  ratesFooter: (json['ratesFooter'] as List<dynamic>)
      .map((e) => RatesFooterItem.fromJson(e as Map<String, dynamic>))
      .toList(),
  reasonCode: $enumDecodeNullable(
    _$RefundReasonCodeEnumMap,
    json['reasonCode'],
  ),
  remaining: json['remaining'] == null
      ? null
      : ReceiptRemaining.fromJson(json['remaining'] as Map<String, dynamic>),
  rounding: json['rounding'] == null
      ? null
      : Money.fromJson(json['rounding'] as Map<String, dynamic>),
  sypDisplay: json['sypDisplay'] as bool,
  tenders: (json['tenders'] as List<dynamic>)
      .map((e) => ReceiptPrintLine.fromJson(e as Map<String, dynamic>))
      .toList(),
  timeZone: json['timeZone'] as String,
  title: $enumDecode(_$ReceiptTitleEnumMap, json['title']),
  toCredit: json['toCredit'] == null
      ? null
      : Money.fromJson(json['toCredit'] as Map<String, dynamic>),
  total: Money.fromJson(json['total'] as Map<String, dynamic>),
  width: $enumDecode(_$ReceiptWidthEnumMap, json['width']),
);

Map<String, dynamic> _$ReceiptPrintToJson(ReceiptPrint instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'branchName': instance.branchName,
      'branding': instance.branding,
      'cashierName': instance.cashierName,
      'change': instance.change,
      'clinicName': instance.clinicName,
      'copy': instance.copy,
      'credit': instance.credit,
      'invoiceNumbers': instance.invoiceNumbers,
      'items': instance.items,
      'nextInstallment': instance.nextInstallment,
      'number': instance.number,
      'offline': instance.offline,
      'optIn': instance.optIn,
      'patient': instance.patient,
      'provisionalNumber': instance.provisionalNumber,
      'ratesFooter': instance.ratesFooter,
      'reasonCode': instance.reasonCode,
      'remaining': instance.remaining,
      'rounding': instance.rounding,
      'sypDisplay': instance.sypDisplay,
      'tenders': instance.tenders,
      'timeZone': instance.timeZone,
      'title': instance.title,
      'toCredit': instance.toCredit,
      'total': instance.total,
      'width': instance.width,
    };

const _$RefundReasonCodeEnumMap = {
  RefundReasonCode.notProvided: 'not_provided',
  RefundReasonCode.wrongCharge: 'wrong_charge',
  RefundReasonCode.patientRequest: 'patient_request',
  RefundReasonCode.other: 'other',
};

const _$ReceiptTitleEnumMap = {
  ReceiptTitle.receipt: 'receipt',
  ReceiptTitle.refund: 'refund',
  ReceiptTitle.deposit: 'deposit',
};

const _$ReceiptWidthEnumMap = {
  ReceiptWidth.value58: '58',
  ReceiptWidth.value80: '80',
  ReceiptWidth.a5: 'a5',
};
