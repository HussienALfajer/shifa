// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'money.dart';
import 'receipt_line.dart';
import 'refund_cap.dart';
import 'refund_to.dart';

part 'refund_preview.g.dart';

@JsonSerializable()
class RefundPreview {
  const RefundPreview({
    required this.cap,
    required this.drawerShort,
    required this.lines,
    required this.sypOffer,
    required this.to,
    required this.toCredit,
    required this.total,
  });

  factory RefundPreview.fromJson(Map<String, Object?> json) =>
      _$RefundPreviewFromJson(json);

  final RefundCap cap;
  final List<BillingCurrency> drawerShort;
  final List<ReceiptLine> lines;
  @JsonKey(includeIfNull: true)
  final Money? sypOffer;
  final RefundTo to;
  @JsonKey(includeIfNull: true)
  final Money? toCredit;
  final Money total;

  Map<String, Object?> toJson() => _$RefundPreviewToJson(this);
}
