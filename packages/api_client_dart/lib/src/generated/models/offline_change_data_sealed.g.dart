// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offline_change_data_sealed.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Map<String, dynamic> _$OfflineChangeDataSealedToJson(
  OfflineChangeDataSealed instance,
) => <String, dynamic>{};

OfflineChangeDataSealedOfflineDoctorDay
_$OfflineChangeDataSealedOfflineDoctorDayFromJson(Map<String, dynamic> json) =>
    OfflineChangeDataSealedOfflineDoctorDay(
      cards: (json['cards'] as List<dynamic>)
          .map((e) => QueueCard.fromJson(e as Map<String, dynamic>))
          .toList(),
      counters: (json['counters'] as List<dynamic>)
          .map((e) => OfflineCounter.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$OfflineChangeDataSealedOfflineDoctorDayToJson(
  OfflineChangeDataSealedOfflineDoctorDay instance,
) => <String, dynamic>{'cards': instance.cards, 'counters': instance.counters};

OfflineChangeDataSealedOfflineAppointment
_$OfflineChangeDataSealedOfflineAppointmentFromJson(
  Map<String, dynamic> json,
) => OfflineChangeDataSealedOfflineAppointment(
  approval: json['approval'] == null
      ? null
      : WaitingApproval.fromJson(json['approval'] as Map<String, dynamic>),
  endsAt: DateTime.parse(json['endsAt'] as String),
  id: json['id'] as String,
  memberId: json['memberId'] as String,
  patientId: json['patientId'] as String,
  queueId: json['queueId'] as String?,
  roomId: json['roomId'] as String?,
  source: $enumDecode(_$AppointmentSourceEnumMap, json['source']),
  startsAt: DateTime.parse(json['startsAt'] as String),
  status: $enumDecode(_$AppointmentStatusEnumMap, json['status']),
  ticketNumber: (json['ticketNumber'] as num?)?.toInt(),
  typeId: json['typeId'] as String,
  updatedAt: DateTime.parse(json['updatedAt'] as String),
);

Map<String, dynamic> _$OfflineChangeDataSealedOfflineAppointmentToJson(
  OfflineChangeDataSealedOfflineAppointment instance,
) => <String, dynamic>{
  'approval': ?instance.approval,
  'endsAt': instance.endsAt.toIso8601String(),
  'id': instance.id,
  'memberId': instance.memberId,
  'patientId': instance.patientId,
  'queueId': ?instance.queueId,
  'roomId': ?instance.roomId,
  'source': instance.source,
  'startsAt': instance.startsAt.toIso8601String(),
  'status': instance.status,
  'ticketNumber': ?instance.ticketNumber,
  'typeId': instance.typeId,
  'updatedAt': instance.updatedAt.toIso8601String(),
};

const _$AppointmentSourceEnumMap = {
  AppointmentSource.phone: 'phone',
  AppointmentSource.inPerson: 'in_person',
  AppointmentSource.walkIn: 'walk_in',
  AppointmentSource.web: 'web',
  AppointmentSource.app: 'app',
};

const _$AppointmentStatusEnumMap = {
  AppointmentStatus.booked: 'booked',
  AppointmentStatus.confirmed: 'confirmed',
  AppointmentStatus.waiting: 'waiting',
  AppointmentStatus.inRoom: 'in_room',
  AppointmentStatus.done: 'done',
  AppointmentStatus.noShow: 'no_show',
  AppointmentStatus.cancelled: 'cancelled',
};

OfflineChangeDataSealedOfflinePatient
_$OfflineChangeDataSealedOfflinePatientFromJson(Map<String, dynamic> json) =>
    OfflineChangeDataSealedOfflinePatient(
      ageYears: (json['ageYears'] as num).toInt(),
      contactPhone: json['contactPhone'] as String,
      displayName: json['displayName'] as String,
      fileNumber: (json['fileNumber'] as num).toInt(),
      id: json['id'] as String,
      noShowCount: (json['noShowCount'] as num).toInt(),
      optIn: json['optIn'] == null
          ? null
          : OptInInvite.fromJson(json['optIn'] as Map<String, dynamic>),
      sex: $enumDecode(_$SexEnumMap, json['sex']),
    );

Map<String, dynamic> _$OfflineChangeDataSealedOfflinePatientToJson(
  OfflineChangeDataSealedOfflinePatient instance,
) => <String, dynamic>{
  'ageYears': instance.ageYears,
  'contactPhone': instance.contactPhone,
  'displayName': instance.displayName,
  'fileNumber': instance.fileNumber,
  'id': instance.id,
  'noShowCount': instance.noShowCount,
  'optIn': ?instance.optIn,
  'sex': instance.sex,
};

const _$SexEnumMap = {Sex.male: 'male', Sex.female: 'female'};

OfflineChangeDataSealedInvoice _$OfflineChangeDataSealedInvoiceFromJson(
  Map<String, dynamic> json,
) => OfflineChangeDataSealedInvoice(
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

Map<String, dynamic> _$OfflineChangeDataSealedInvoiceToJson(
  OfflineChangeDataSealedInvoice instance,
) => <String, dynamic>{
  'appointmentId': ?instance.appointmentId,
  'branchId': instance.branchId,
  'createdAt': instance.createdAt.toIso8601String(),
  'currency': instance.currency,
  'currencyLocked': instance.currencyLocked,
  'discount': ?instance.discount,
  'discountReasonCode': ?instance.discountReasonCode,
  'doctor': instance.doctor,
  'due': instance.due,
  'equivalents': instance.equivalents,
  'id': instance.id,
  'issuedAt': ?instance.issuedAt?.toIso8601String(),
  'issuedByName': ?instance.issuedByName,
  'lines': instance.lines,
  'lockReason': ?instance.lockReason,
  'number': ?instance.number,
  'openBalanceElsewhere': instance.openBalanceElsewhere,
  'patient': instance.patient,
  'patientCredit': ?instance.patientCredit,
  'payments': instance.payments,
  'plan': ?instance.plan,
  'planName': ?instance.planName,
  'provisionalNumber': ?instance.provisionalNumber,
  'reductions': instance.reductions,
  'replacesId': ?instance.replacesId,
  'state': instance.state,
  'totals': instance.totals,
  'version': instance.version,
  'voided': ?instance.voided,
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

OfflineChangeDataSealedReceipt _$OfflineChangeDataSealedReceiptFromJson(
  Map<String, dynamic> json,
) => OfflineChangeDataSealedReceipt(
  allocations: (json['allocations'] as List<dynamic>)
      .map((e) => ReceiptAllocation.fromJson(e as Map<String, dynamic>))
      .toList(),
  at: DateTime.parse(json['at'] as String),
  branchId: json['branchId'] as String,
  cashierName: json['cashierName'] as String?,
  copy: json['copy'] as bool,
  currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
  id: json['id'] as String,
  invoiceIds: (json['invoiceIds'] as List<dynamic>)
      .map((e) => e as String)
      .toList(),
  kind: $enumDecode(_$ReceiptKindEnumMap, json['kind']),
  lines: (json['lines'] as List<dynamic>)
      .map((e) => ReceiptLine.fromJson(e as Map<String, dynamic>))
      .toList(),
  number: json['number'] as String?,
  offline: json['offline'] as bool,
  patientId: json['patientId'] as String,
  provisionalNumber: (json['provisionalNumber'] as num?)?.toInt(),
  reasonCode: $enumDecodeNullable(
    _$RefundReasonCodeEnumMap,
    json['reasonCode'],
  ),
  refundsReceiptId: json['refundsReceiptId'] as String?,
  rounding: json['rounding'] == null
      ? null
      : Money.fromJson(json['rounding'] as Map<String, dynamic>),
  sessionId: json['sessionId'] as String?,
  toCredit: json['toCredit'] == null
      ? null
      : Money.fromJson(json['toCredit'] as Map<String, dynamic>),
);

Map<String, dynamic> _$OfflineChangeDataSealedReceiptToJson(
  OfflineChangeDataSealedReceipt instance,
) => <String, dynamic>{
  'allocations': instance.allocations,
  'at': instance.at.toIso8601String(),
  'branchId': instance.branchId,
  'cashierName': ?instance.cashierName,
  'copy': instance.copy,
  'currency': instance.currency,
  'id': instance.id,
  'invoiceIds': instance.invoiceIds,
  'kind': instance.kind,
  'lines': instance.lines,
  'number': ?instance.number,
  'offline': instance.offline,
  'patientId': instance.patientId,
  'provisionalNumber': ?instance.provisionalNumber,
  'reasonCode': ?instance.reasonCode,
  'refundsReceiptId': ?instance.refundsReceiptId,
  'rounding': ?instance.rounding,
  'sessionId': ?instance.sessionId,
  'toCredit': ?instance.toCredit,
};

const _$ReceiptKindEnumMap = {
  ReceiptKind.payment: 'payment',
  ReceiptKind.deposit: 'deposit',
  ReceiptKind.refund: 'refund',
};

const _$RefundReasonCodeEnumMap = {
  RefundReasonCode.notProvided: 'not_provided',
  RefundReasonCode.wrongCharge: 'wrong_charge',
  RefundReasonCode.patientRequest: 'patient_request',
  RefundReasonCode.other: 'other',
};

OfflineChangeDataSealedOfflineRates
_$OfflineChangeDataSealedOfflineRatesFromJson(Map<String, dynamic> json) =>
    OfflineChangeDataSealedOfflineRates(
      baseValue: $enumDecode(_$BillingCurrencyEnumMap, json['baseValue']),
      branchId: json['branchId'] as String,
      enabled: (json['enabled'] as List<dynamic>)
          .map((e) => $enumDecode(_$BillingCurrencyEnumMap, e))
          .toList(),
      next: (json['next'] as List<dynamic>)
          .map((e) => BillingRate.fromJson(e as Map<String, dynamic>))
          .toList(),
      rates: (json['rates'] as List<dynamic>)
          .map((e) => RateNow.fromJson(e as Map<String, dynamic>))
          .toList(),
      serverTime: DateTime.parse(json['serverTime'] as String),
      staleHours: (json['staleHours'] as num).toInt(),
      syncedAt: DateTime.parse(json['syncedAt'] as String),
    );

Map<String, dynamic> _$OfflineChangeDataSealedOfflineRatesToJson(
  OfflineChangeDataSealedOfflineRates instance,
) => <String, dynamic>{
  'baseValue': instance.baseValue,
  'branchId': instance.branchId,
  'enabled': instance.enabled,
  'next': instance.next,
  'rates': instance.rates,
  'serverTime': instance.serverTime.toIso8601String(),
  'staleHours': instance.staleHours,
  'syncedAt': instance.syncedAt.toIso8601String(),
};

OfflineChangeDataSealedBranchService
_$OfflineChangeDataSealedBranchServiceFromJson(Map<String, dynamic> json) =>
    OfflineChangeDataSealedBranchService(
      appointmentTypeIds: (json['appointmentTypeIds'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
      code: json['code'] as String?,
      currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
      id: json['id'] as String,
      name: json['name'] as String,
      price: Money.fromJson(json['price'] as Map<String, dynamic>),
      priceSource: $enumDecode(
        _$ServicePriceSourceEnumMap,
        json['priceSource'],
      ),
    );

Map<String, dynamic> _$OfflineChangeDataSealedBranchServiceToJson(
  OfflineChangeDataSealedBranchService instance,
) => <String, dynamic>{
  'appointmentTypeIds': instance.appointmentTypeIds,
  'code': ?instance.code,
  'currency': instance.currency,
  'id': instance.id,
  'name': instance.name,
  'price': instance.price,
  'priceSource': instance.priceSource,
};

const _$ServicePriceSourceEnumMap = {
  ServicePriceSource.branch: 'branch',
  ServicePriceSource.clinic: 'clinic',
};

OfflineChangeDataSealedOfflineSession
_$OfflineChangeDataSealedOfflineSessionFromJson(Map<String, dynamic> json) =>
    OfflineChangeDataSealedOfflineSession(
      branchDay: json['branchDay'] as String,
      branchId: json['branchId'] as String,
      currencies: (json['currencies'] as List<dynamic>)
          .map((e) => $enumDecode(_$BillingCurrencyEnumMap, e))
          .toList(),
      id: json['id'] as String,
      openedAt: DateTime.parse(json['openedAt'] as String),
      state: $enumDecode(_$SessionStateEnumMap, json['state']),
    );

Map<String, dynamic> _$OfflineChangeDataSealedOfflineSessionToJson(
  OfflineChangeDataSealedOfflineSession instance,
) => <String, dynamic>{
  'branchDay': instance.branchDay,
  'branchId': instance.branchId,
  'currencies': instance.currencies,
  'id': instance.id,
  'openedAt': instance.openedAt.toIso8601String(),
  'state': instance.state,
};

const _$SessionStateEnumMap = {
  SessionState.open: 'open',
  SessionState.counting: 'counting',
  SessionState.awaitingApproval: 'awaiting_approval',
  SessionState.closed: 'closed',
  SessionState.notClosed: 'not_closed',
};
