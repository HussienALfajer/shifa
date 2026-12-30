// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'invoice_discount.dart';
import 'invoice_line_converted.dart';
import 'invoice_line_source.dart';
import 'line_price_source.dart';
import 'line_treatment.dart';
import 'money.dart';
import 'tooth_number.dart';

part 'invoice_line.g.dart';

@JsonSerializable()
class InvoiceLine {
  const InvoiceLine({
    required this.addedByMemberId,
    required this.converted,
    required this.discount,
    required this.doctorMemberId,
    required this.id,
    required this.labCost,
    required this.name,
    required this.priceSource,
    required this.quantity,
    required this.serviceId,
    required this.source,
    required this.teeth,
    required this.total,
    required this.treatment,
    required this.unitPrice,
  });

  factory InvoiceLine.fromJson(Map<String, Object?> json) =>
      _$InvoiceLineFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? addedByMemberId;
  @JsonKey(includeIfNull: true)
  final InvoiceLineConverted? converted;
  @JsonKey(includeIfNull: true)
  final InvoiceDiscount? discount;
  final String doctorMemberId;
  final String id;
  @JsonKey(includeIfNull: true)
  final Money? labCost;
  final String name;
  final LinePriceSource priceSource;
  final int quantity;
  final String serviceId;
  final InvoiceLineSource source;
  final List<ToothNumber> teeth;
  final Money total;
  @JsonKey(includeIfNull: true)
  final LineTreatment? treatment;
  final Money unitPrice;

  Map<String, Object?> toJson() => _$InvoiceLineToJson(this);
}
