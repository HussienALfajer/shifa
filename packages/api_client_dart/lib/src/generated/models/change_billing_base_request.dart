// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';

part 'change_billing_base_request.g.dart';

@JsonSerializable()
class ChangeBillingBaseRequest {
  const ChangeBillingBaseRequest({
    required this.currency,
    required this.expectVersion,
    required this.reason,
  });

  factory ChangeBillingBaseRequest.fromJson(Map<String, Object?> json) =>
      _$ChangeBillingBaseRequestFromJson(json);

  final BillingCurrency currency;
  final int expectVersion;
  final String reason;

  Map<String, Object?> toJson() => _$ChangeBillingBaseRequestToJson(this);
}
