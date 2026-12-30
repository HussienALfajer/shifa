// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'invoice.dart';
import 'invoice_reduction.dart';
import 'receipt.dart';
import 'review_ended.dart';

part 'review_done.g.dart';

@JsonSerializable()
class ReviewDone {
  const ReviewDone({
    required this.ended,
    required this.invoice,
    required this.receipt,
    required this.reduction,
  });

  factory ReviewDone.fromJson(Map<String, Object?> json) =>
      _$ReviewDoneFromJson(json);

  final ReviewEnded ended;
  @JsonKey(includeIfNull: true)
  final Invoice? invoice;
  @JsonKey(includeIfNull: true)
  final Receipt? receipt;
  @JsonKey(includeIfNull: true)
  final InvoiceReduction? reduction;

  Map<String, Object?> toJson() => _$ReviewDoneToJson(this);
}
