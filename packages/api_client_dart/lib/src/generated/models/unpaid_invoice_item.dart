// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'equivalents.dart';
import 'invoice_doctor.dart';
import 'invoice_patient.dart';
import 'invoice_state.dart';
import 'money.dart';

part 'unpaid_invoice_item.g.dart';

@JsonSerializable()
class UnpaidInvoiceItem {
  const UnpaidInvoiceItem({
    required this.balance,
    required this.createdAt,
    required this.doctor,
    required this.equivalents,
    required this.id,
    required this.number,
    required this.patient,
    required this.state,
  });

  factory UnpaidInvoiceItem.fromJson(Map<String, Object?> json) =>
      _$UnpaidInvoiceItemFromJson(json);

  final Money balance;
  final DateTime createdAt;
  final InvoiceDoctor doctor;
  final Equivalents equivalents;
  final String id;
  @JsonKey(includeIfNull: true)
  final String? number;
  final InvoicePatient patient;
  final InvoiceState state;

  Map<String, Object?> toJson() => _$UnpaidInvoiceItemToJson(this);
}
