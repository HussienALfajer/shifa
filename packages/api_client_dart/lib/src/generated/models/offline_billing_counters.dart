// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'offline_billing_counters.g.dart';

@JsonSerializable()
class OfflineBillingCounters {
  const OfflineBillingCounters({
    required this.nextInvoice,
    required this.nextReceipt,
  });

  factory OfflineBillingCounters.fromJson(Map<String, Object?> json) =>
      _$OfflineBillingCountersFromJson(json);

  final int nextInvoice;
  final int nextReceipt;

  Map<String, Object?> toJson() => _$OfflineBillingCountersToJson(this);
}
