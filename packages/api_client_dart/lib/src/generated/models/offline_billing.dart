// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_context.dart';
import 'branch_service.dart';
import 'invoice.dart';
import 'money.dart';
import 'offline_billing_counters.dart';
import 'offline_patient_credit.dart';
import 'offline_rates.dart';
import 'offline_session.dart';

part 'offline_billing.g.dart';

@JsonSerializable()
class OfflineBilling {
  const OfflineBilling({
    required this.context,
    required this.counters,
    required this.drawerCash,
    required this.openInvoices,
    required this.patientCredit,
    required this.rates,
    required this.services,
    required this.session,
  });

  factory OfflineBilling.fromJson(Map<String, Object?> json) =>
      _$OfflineBillingFromJson(json);

  final BillingContext context;
  final OfflineBillingCounters counters;
  final List<Money> drawerCash;
  final List<Invoice> openInvoices;
  final List<OfflinePatientCredit> patientCredit;
  final OfflineRates rates;
  final List<BranchService> services;
  @JsonKey(includeIfNull: true)
  final OfflineSession? session;

  Map<String, Object?> toJson() => _$OfflineBillingToJson(this);
}
