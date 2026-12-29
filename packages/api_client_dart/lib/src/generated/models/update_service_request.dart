// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'price_minor.dart';
import 'service_branch_price.dart';
import 'service_dental_input.dart';

part 'update_service_request.g.dart';

@JsonSerializable()
class UpdateServiceRequest {
  const UpdateServiceRequest({
    required this.expectVersion,
    this.active,
    this.appointmentTypeIds,
    this.branchPrices,
    this.code,
    this.currency,
    this.dental,
    this.name,
    this.price,
  });

  factory UpdateServiceRequest.fromJson(Map<String, Object?> json) =>
      _$UpdateServiceRequestFromJson(json);

  @JsonKey(includeIfNull: false)
  final bool? active;
  @JsonKey(includeIfNull: false)
  final List<String>? appointmentTypeIds;
  @JsonKey(includeIfNull: false)
  final List<ServiceBranchPrice>? branchPrices;
  @JsonKey(includeIfNull: false)
  final String? code;
  @JsonKey(includeIfNull: false)
  final BillingCurrency? currency;
  @JsonKey(includeIfNull: false)
  final ServiceDentalInput? dental;
  final int expectVersion;
  @JsonKey(includeIfNull: false)
  final String? name;
  @JsonKey(includeIfNull: false)
  final PriceMinor? price;

  Map<String, Object?> toJson() => _$UpdateServiceRequestToJson(this);
}
