// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';
import 'next_installment.dart';
import 'open_invoice_item.dart';
import 'owed_amount.dart';
import 'patient_credit.dart';

part 'patient_balance.g.dart';

@JsonSerializable()
class PatientBalance {
  const PatientBalance({
    required this.approxTotalBase,
    required this.credit,
    required this.hasInvoices,
    required this.nextInstallment,
    required this.openInvoices,
    required this.owes,
    required this.patientId,
  });

  factory PatientBalance.fromJson(Map<String, Object?> json) =>
      _$PatientBalanceFromJson(json);

  @JsonKey(includeIfNull: true)
  final Money? approxTotalBase;
  final PatientCredit credit;
  final bool hasInvoices;
  @JsonKey(includeIfNull: true)
  final NextInstallment? nextInstallment;
  final List<OpenInvoiceItem> openInvoices;
  final List<OwedAmount> owes;
  final String patientId;

  Map<String, Object?> toJson() => _$PatientBalanceToJson(this);
}
