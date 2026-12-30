// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'invoice_state.dart';
import 'money.dart';
import 'next_installment.dart';
import 'plan_invoice_kind.dart';

part 'plan_invoice.g.dart';

@JsonSerializable()
class PlanInvoice {
  const PlanInvoice({
    required this.balance,
    required this.due,
    required this.id,
    required this.issuedAt,
    required this.kind,
    required this.nextInstallment,
    required this.number,
    required this.paid,
    required this.state,
    required this.total,
  });

  factory PlanInvoice.fromJson(Map<String, Object?> json) =>
      _$PlanInvoiceFromJson(json);

  final Money balance;
  final Money due;
  final String id;
  @JsonKey(includeIfNull: true)
  final DateTime? issuedAt;
  final PlanInvoiceKind kind;
  @JsonKey(includeIfNull: true)
  final NextInstallment? nextInstallment;
  @JsonKey(includeIfNull: true)
  final String? number;
  final Money paid;
  final InvoiceState state;
  final Money total;

  Map<String, Object?> toJson() => _$PlanInvoiceToJson(this);
}
