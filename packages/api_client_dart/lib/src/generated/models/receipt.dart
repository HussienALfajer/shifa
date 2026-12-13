// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'money.dart';
import 'receipt_allocation.dart';
import 'receipt_kind.dart';
import 'receipt_line.dart';
import 'refund_reason_code.dart';

part 'receipt.g.dart';

@JsonSerializable()
class Receipt {
  const Receipt({
    required this.allocations,
    required this.at,
    required this.branchId,
    required this.cashierName,
    required this.copy,
    required this.currency,
    required this.id,
    required this.invoiceIds,
    required this.kind,
    required this.lines,
    required this.number,
    required this.offline,
    required this.patientId,
    required this.provisionalNumber,
    required this.reasonCode,
    required this.refundsReceiptId,
    required this.rounding,
    required this.sessionId,
    required this.toCredit,
  });

  factory Receipt.fromJson(Map<String, Object?> json) =>
      _$ReceiptFromJson(json);

  final List<ReceiptAllocation> allocations;
  final DateTime at;
  final String branchId;
  @JsonKey(includeIfNull: true)
  final String? cashierName;
  final bool copy;
  final BillingCurrency currency;
  final String id;
  final List<String> invoiceIds;
  final ReceiptKind kind;
  final List<ReceiptLine> lines;
  @JsonKey(includeIfNull: true)
  final String? number;
  final bool offline;
  final String patientId;
  @JsonKey(includeIfNull: true)
  final int? provisionalNumber;
  @JsonKey(includeIfNull: true)
  final RefundReasonCode? reasonCode;
  @JsonKey(includeIfNull: true)
  final String? refundsReceiptId;
  @JsonKey(includeIfNull: true)
  final Money? rounding;
  @JsonKey(includeIfNull: true)
  final String? sessionId;
  @JsonKey(includeIfNull: true)
  final Money? toCredit;

  Map<String, Object?> toJson() => _$ReceiptToJson(this);
}
