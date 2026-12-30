// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'invoice_state.dart';
import 'money.dart';
import 'open_invoice_doctor.dart';

part 'open_invoice_item.g.dart';

@JsonSerializable()
class OpenInvoiceItem {
  const OpenInvoiceItem({
    required this.balance,
    required this.doctor,
    required this.id,
    required this.issuedAt,
    required this.number,
    required this.planName,
    required this.state,
    required this.total,
  });

  factory OpenInvoiceItem.fromJson(Map<String, Object?> json) =>
      _$OpenInvoiceItemFromJson(json);

  final Money balance;
  final OpenInvoiceDoctor doctor;
  final String id;
  @JsonKey(includeIfNull: true)
  final DateTime? issuedAt;
  @JsonKey(includeIfNull: true)
  final String? number;
  @JsonKey(includeIfNull: true)
  final String? planName;
  final InvoiceState state;
  final Money total;

  Map<String, Object?> toJson() => _$OpenInvoiceItemToJson(this);
}
