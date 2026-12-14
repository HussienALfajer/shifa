// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offline_billing_counters.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OfflineBillingCounters _$OfflineBillingCountersFromJson(
  Map<String, dynamic> json,
) => OfflineBillingCounters(
  nextInvoice: (json['nextInvoice'] as num).toInt(),
  nextReceipt: (json['nextReceipt'] as num).toInt(),
);

Map<String, dynamic> _$OfflineBillingCountersToJson(
  OfflineBillingCounters instance,
) => <String, dynamic>{
  'nextInvoice': instance.nextInvoice,
  'nextReceipt': instance.nextReceipt,
};
