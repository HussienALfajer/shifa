// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offline_command_payload.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OfflineCommandPayload _$OfflineCommandPayloadFromJson(
  Map<String, dynamic> json,
) => OfflineCommandPayload(
  invoiceRefs: (json['invoiceRefs'] as List<dynamic>?)
      ?.map((e) => e as String)
      .toList(),
  appointmentId: json['appointmentId'] as String?,
  arrived: json['arrived'] as bool?,
  branchId: json['branchId'] as String?,
  changeCurrencies: (json['changeCurrencies'] as List<dynamic>?)
      ?.map((e) => $enumDecode(_$BillingCurrencyEnumMap, e))
      .toList(),
  currency: $enumDecodeNullable(_$BillingCurrencyEnumMap, json['currency']),
  discount: json['discount'] == null
      ? null
      : DiscountInput.fromJson(json['discount'] as Map<String, dynamic>),
  discountReasonCode: $enumDecodeNullable(
    _$DiscountReasonCodeEnumMap,
    json['discountReasonCode'],
  ),
  doctorMemberId: json['doctorMemberId'] as String?,
  doneAppointmentId: json['doneAppointmentId'] as String?,
  dueSeen: json['dueSeen'] as String?,
  invoiceRef: json['invoiceRef'] as String?,
  afterAppointmentId: json['afterAppointmentId'] as String?,
  lines: (json['lines'] as List<dynamic>?)
      ?.map((e) => OfflineInvoiceLine.fromJson(e as Map<String, dynamic>))
      .toList(),
  minutes: (json['minutes'] as num?)?.toInt(),
  note: json['note'] as String?,
  patient: json['patient'] == null
      ? null
      : CreatePatientRequest.fromJson(json['patient'] as Map<String, dynamic>),
  patientId: json['patientId'] as String?,
  patientRef: json['patientRef'] as String?,
  provisionalFileNumber: (json['provisionalFileNumber'] as num?)?.toInt(),
  provisionalNumber: (json['provisionalNumber'] as num?)?.toInt(),
  provisionalTicketNumber: (json['provisionalTicketNumber'] as num?)?.toInt(),
  provisionalToken: json['provisionalToken'] as String?,
  queueId: json['queueId'] as String?,
  useCredit: json['useCredit'] as String?,
  reason: json['reason'] as String?,
  reasonCode: json['reasonCode'] as String?,
  receiptRef: json['receiptRef'] as String?,
  refundLines: (json['refundLines'] as List<dynamic>?)
      ?.map((e) => RefundLineInput.fromJson(e as Map<String, dynamic>))
      .toList(),
  refundTo: $enumDecodeNullable(_$RefundToEnumMap, json['refundTo']),
  residue: $enumDecodeNullable(_$ResidueChoiceEnumMap, json['residue']),
  roomId: json['roomId'] as String?,
  sessionId: json['sessionId'] as String?,
  started: json['started'] as bool?,
  tenders: (json['tenders'] as List<dynamic>?)
      ?.map((e) => OfflineTender.fromJson(e as Map<String, dynamic>))
      .toList(),
  to: $enumDecodeNullable(_$QueueMoveToEnumMap, json['to']),
  typeId: json['typeId'] as String?,
  ratesSeen: (json['ratesSeen'] as List<dynamic>?)
      ?.map((e) => OfflineRateSeen.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$OfflineCommandPayloadToJson(
  OfflineCommandPayload instance,
) => <String, dynamic>{
  'afterAppointmentId': ?instance.afterAppointmentId,
  'appointmentId': ?instance.appointmentId,
  'arrived': ?instance.arrived,
  'branchId': ?instance.branchId,
  'changeCurrencies': ?instance.changeCurrencies,
  'currency': ?instance.currency,
  'discount': ?instance.discount,
  'discountReasonCode': ?instance.discountReasonCode,
  'doctorMemberId': ?instance.doctorMemberId,
  'doneAppointmentId': ?instance.doneAppointmentId,
  'dueSeen': ?instance.dueSeen,
  'invoiceRef': ?instance.invoiceRef,
  'invoiceRefs': ?instance.invoiceRefs,
  'lines': ?instance.lines,
  'minutes': ?instance.minutes,
  'note': ?instance.note,
  'patient': ?instance.patient,
  'patientId': ?instance.patientId,
  'patientRef': ?instance.patientRef,
  'provisionalFileNumber': ?instance.provisionalFileNumber,
  'provisionalNumber': ?instance.provisionalNumber,
  'provisionalTicketNumber': ?instance.provisionalTicketNumber,
  'provisionalToken': ?instance.provisionalToken,
  'queueId': ?instance.queueId,
  'ratesSeen': ?instance.ratesSeen,
  'reason': ?instance.reason,
  'reasonCode': ?instance.reasonCode,
  'receiptRef': ?instance.receiptRef,
  'refundLines': ?instance.refundLines,
  'refundTo': ?instance.refundTo,
  'residue': ?instance.residue,
  'roomId': ?instance.roomId,
  'sessionId': ?instance.sessionId,
  'started': ?instance.started,
  'tenders': ?instance.tenders,
  'to': ?instance.to,
  'typeId': ?instance.typeId,
  'useCredit': ?instance.useCredit,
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

const _$RefundToEnumMap = {RefundTo.cash: 'cash', RefundTo.credit: 'credit'};

const _$ResidueChoiceEnumMap = {
  ResidueChoice.rounding: 'rounding',
  ResidueChoice.credit: 'credit',
};

const _$QueueMoveToEnumMap = {
  QueueMoveTo.up: 'up',
  QueueMoveTo.down: 'down',
  QueueMoveTo.skip: 'skip',
  QueueMoveTo.after: 'after',
};
