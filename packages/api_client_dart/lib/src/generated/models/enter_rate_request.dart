// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'rate_scope.dart';
import 'rate_text.dart';

part 'enter_rate_request.g.dart';

@JsonSerializable()
class EnterRateRequest {
  const EnterRateRequest({
    required this.currency,
    required this.scope,
    this.branchId,
    this.confirmLargeChange,
    this.effectiveAt,
    this.endsBranchOverride,
    this.give,
    this.note,
    this.reason,
    this.receive,
  });

  factory EnterRateRequest.fromJson(Map<String, Object?> json) =>
      _$EnterRateRequestFromJson(json);

  @JsonKey(includeIfNull: false)
  final String? branchId;
  @JsonKey(includeIfNull: false)
  final bool? confirmLargeChange;
  final BillingCurrency currency;
  @JsonKey(includeIfNull: false)
  final DateTime? effectiveAt;
  @JsonKey(includeIfNull: false)
  final bool? endsBranchOverride;
  @JsonKey(includeIfNull: false)
  final RateText? give;
  @JsonKey(includeIfNull: false)
  final String? note;
  @JsonKey(includeIfNull: false)
  final String? reason;
  @JsonKey(includeIfNull: false)
  final RateText? receive;
  final RateScope scope;

  Map<String, Object?> toJson() => _$EnterRateRequestToJson(this);
}
