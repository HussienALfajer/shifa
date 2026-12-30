// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'equivalents.dart';
import 'invoice_doctor.dart';
import 'invoice_patient.dart';
import 'invoice_print_line.dart';
import 'invoice_state.dart';
import 'invoice_totals.dart';
import 'money.dart';
import 'plan.dart';
import 'print_copy.dart';
import 'rates_footer_item.dart';
import 'receipt_branding.dart';

part 'invoice_print.g.dart';

@JsonSerializable()
class InvoicePrint {
  const InvoicePrint({
    required this.branchName,
    required this.branding,
    required this.clinicName,
    required this.copy,
    required this.doctor,
    required this.equivalents,
    required this.issuedAt,
    required this.lines,
    required this.number,
    required this.patient,
    required this.plan,
    required this.provisionalNumber,
    required this.ratesFooter,
    required this.reduced,
    required this.state,
    required this.sypDisplay,
    required this.timeZone,
    required this.totals,
  });

  factory InvoicePrint.fromJson(Map<String, Object?> json) =>
      _$InvoicePrintFromJson(json);

  final String branchName;
  final ReceiptBranding branding;
  final String clinicName;
  @JsonKey(includeIfNull: true)
  final PrintCopy? copy;
  final InvoiceDoctor doctor;
  final Equivalents equivalents;
  @JsonKey(includeIfNull: true)
  final DateTime? issuedAt;
  final List<InvoicePrintLine> lines;
  @JsonKey(includeIfNull: true)
  final String? number;
  final InvoicePatient patient;
  @JsonKey(includeIfNull: true)
  final Plan? plan;
  @JsonKey(includeIfNull: true)
  final int? provisionalNumber;
  final List<RatesFooterItem> ratesFooter;
  @JsonKey(includeIfNull: true)
  final Money? reduced;
  final InvoiceState state;
  final bool sypDisplay;
  final String timeZone;
  final InvoiceTotals totals;

  Map<String, Object?> toJson() => _$InvoicePrintToJson(this);
}
