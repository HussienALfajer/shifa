// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';
import 'plan_account_part.dart';
import 'plan_invoice.dart';

part 'plan_account.g.dart';

@JsonSerializable()
class PlanAccount {
  const PlanAccount({
    required this.invoices,
    required this.parts,
    required this.patientCredit,
    required this.planId,
  });

  factory PlanAccount.fromJson(Map<String, Object?> json) =>
      _$PlanAccountFromJson(json);

  final List<PlanInvoice> invoices;
  final List<PlanAccountPart> parts;
  final Money patientCredit;
  final String planId;

  Map<String, Object?> toJson() => _$PlanAccountToJson(this);
}
