// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'amount_minor.dart';
import 'billing_currency.dart';
import 'excess_as.dart';
import 'review_action.dart';

part 'end_review_request.g.dart';

@JsonSerializable()
class EndReviewRequest {
  const EndReviewRequest({
    required this.commandId,
    required this.how,
    this.currency,
    this.excess,
    this.excessAs,
    this.price,
    this.reason,
    this.serviceId,
    this.units,
  });

  factory EndReviewRequest.fromJson(Map<String, Object?> json) =>
      _$EndReviewRequestFromJson(json);

  final String commandId;
  @JsonKey(includeIfNull: false)
  final BillingCurrency? currency;
  @JsonKey(includeIfNull: false)
  final AmountMinor? excess;
  @JsonKey(includeIfNull: false)
  final ExcessAs? excessAs;
  final ReviewAction how;
  @JsonKey(includeIfNull: false)
  final AmountMinor? price;
  @JsonKey(includeIfNull: false)
  final String? reason;
  @JsonKey(includeIfNull: false)
  final String? serviceId;
  @JsonKey(includeIfNull: false)
  final int? units;

  Map<String, Object?> toJson() => _$EndReviewRequestToJson(this);
}
