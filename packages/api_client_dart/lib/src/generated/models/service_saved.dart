// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'money.dart';
import 'service_branch_price.dart';
import 'service_dental.dart';
import 'service_type_moved.dart';

part 'service_saved.g.dart';

@JsonSerializable()
class ServiceSaved {
  const ServiceSaved({
    required this.active,
    required this.appointmentTypeIds,
    required this.branchPrices,
    required this.code,
    required this.currency,
    required this.dental,
    required this.id,
    required this.moved,
    required this.name,
    required this.price,
    required this.updatedAt,
    required this.updatedByName,
    required this.usedCount,
    required this.version,
  });

  factory ServiceSaved.fromJson(Map<String, Object?> json) =>
      _$ServiceSavedFromJson(json);

  final bool active;
  final List<String> appointmentTypeIds;
  final List<ServiceBranchPrice> branchPrices;
  @JsonKey(includeIfNull: true)
  final String? code;
  final BillingCurrency currency;
  @JsonKey(includeIfNull: true)
  final ServiceDental? dental;
  final String id;
  final List<ServiceTypeMoved> moved;
  final String name;
  @JsonKey(includeIfNull: true)
  final Money? price;
  final DateTime updatedAt;
  @JsonKey(includeIfNull: true)
  final String? updatedByName;
  final int usedCount;
  final int version;

  Map<String, Object?> toJson() => _$ServiceSavedToJson(this);
}
