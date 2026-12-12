// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'money.dart';
import 'service_price_source.dart';

part 'branch_service.g.dart';

@JsonSerializable()
class BranchService {
  const BranchService({
    required this.appointmentTypeIds,
    required this.code,
    required this.currency,
    required this.id,
    required this.name,
    required this.price,
    required this.priceSource,
  });

  factory BranchService.fromJson(Map<String, Object?> json) =>
      _$BranchServiceFromJson(json);

  final List<String> appointmentTypeIds;
  @JsonKey(includeIfNull: true)
  final String? code;
  final BillingCurrency currency;
  final String id;
  final String name;
  final Money price;
  final ServicePriceSource priceSource;

  Map<String, Object?> toJson() => _$BranchServiceToJson(this);
}
