// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'price_minor.dart';
import 'service_branch_price.dart';

part 'create_service_request.g.dart';

@JsonSerializable()
class CreateServiceRequest {
  const CreateServiceRequest({
    required this.currency,
    required this.name,
    required this.price,
    this.active,
    this.appointmentTypeIds,
    this.branchPrices,
    this.code,
  });

  factory CreateServiceRequest.fromJson(Map<String, Object?> json) =>
      _$CreateServiceRequestFromJson(json);

  @JsonKey(includeIfNull: false)
  final bool? active;
  @JsonKey(includeIfNull: false)
  final List<String>? appointmentTypeIds;
  @JsonKey(includeIfNull: false)
  final List<ServiceBranchPrice>? branchPrices;
  @JsonKey(includeIfNull: false)
  final String? code;
  final BillingCurrency currency;
  final String name;
  final PriceMinor price;

  Map<String, Object?> toJson() => _$CreateServiceRequestToJson(this);
}
