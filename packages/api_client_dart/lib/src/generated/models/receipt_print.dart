// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'invoice_patient.dart';
import 'money.dart';
import 'next_installment.dart';
import 'opt_in_invite.dart';
import 'print_copy.dart';
import 'rates_footer_item.dart';
import 'receipt_branding.dart';
import 'receipt_print_item.dart';
import 'receipt_print_line.dart';
import 'receipt_print_offline.dart';
import 'receipt_remaining.dart';
import 'receipt_title.dart';
import 'receipt_width.dart';
import 'refund_reason_code.dart';

part 'receipt_print.g.dart';

@JsonSerializable()
class ReceiptPrint {
  const ReceiptPrint({
    required this.at,
    required this.branchName,
    required this.branding,
    required this.cashierName,
    required this.change,
    required this.clinicName,
    required this.copy,
    required this.credit,
    required this.invoiceNumbers,
    required this.items,
    required this.nextInstallment,
    required this.number,
    required this.offline,
    required this.optIn,
    required this.patient,
    required this.provisionalNumber,
    required this.ratesFooter,
    required this.reasonCode,
    required this.remaining,
    required this.rounding,
    required this.sypDisplay,
    required this.tenders,
    required this.timeZone,
    required this.title,
    required this.toCredit,
    required this.total,
    required this.width,
  });

  factory ReceiptPrint.fromJson(Map<String, Object?> json) =>
      _$ReceiptPrintFromJson(json);

  final DateTime at;
  final String branchName;
  final ReceiptBranding branding;
  @JsonKey(includeIfNull: true)
  final String? cashierName;
  final List<ReceiptPrintLine> change;
  final String clinicName;
  @JsonKey(includeIfNull: true)
  final PrintCopy? copy;
  @JsonKey(includeIfNull: true)
  final Money? credit;
  final List<String> invoiceNumbers;
  final List<ReceiptPrintItem> items;
  @JsonKey(includeIfNull: true)
  final NextInstallment? nextInstallment;
  @JsonKey(includeIfNull: true)
  final String? number;
  @JsonKey(includeIfNull: true)
  final ReceiptPrintOffline? offline;
  @JsonKey(includeIfNull: true)
  final OptInInvite? optIn;
  final InvoicePatient patient;
  @JsonKey(includeIfNull: true)
  final int? provisionalNumber;
  final List<RatesFooterItem> ratesFooter;
  @JsonKey(includeIfNull: true)
  final RefundReasonCode? reasonCode;
  @JsonKey(includeIfNull: true)
  final ReceiptRemaining? remaining;
  @JsonKey(includeIfNull: true)
  final Money? rounding;
  final bool sypDisplay;
  final List<ReceiptPrintLine> tenders;
  final String timeZone;
  final ReceiptTitle title;
  @JsonKey(includeIfNull: true)
  final Money? toCredit;
  final Money total;
  final ReceiptWidth width;

  Map<String, Object?> toJson() => _$ReceiptPrintToJson(this);
}
