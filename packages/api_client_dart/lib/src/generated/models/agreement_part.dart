// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'amount_minor.dart';
import 'billing_currency.dart';
import 'plan_installment_input.dart';

part 'agreement_part.g.dart';

@JsonSerializable()
class AgreementPart {
  const AgreementPart({
    required this.currency,
    required this.downPayment,
    required this.installments,
  });

  factory AgreementPart.fromJson(Map<String, Object?> json) =>
      _$AgreementPartFromJson(json);

  final BillingCurrency currency;
  final AmountMinor downPayment;
  final List<PlanInstallmentInput> installments;

  Map<String, Object?> toJson() => _$AgreementPartToJson(this);
}
