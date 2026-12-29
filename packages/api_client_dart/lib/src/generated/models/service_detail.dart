// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'money.dart';
import 'service_branch_price.dart';
import 'service_change.dart';
import 'service_dental.dart';

part 'service_detail.g.dart';

@JsonSerializable()
class ServiceDetail {
  const ServiceDetail({
    required this.active,
    required this.appointmentTypeIds,
    required this.branchPrices,
    required this.code,
    required this.currency,
    required this.dental,
    required this.draftsAffected,
    required this.history,
    required this.id,
    required this.name,
    required this.price,
    required this.updatedAt,
    required this.updatedByName,
    required this.usedCount,
    required this.version,
  });

  factory ServiceDetail.fromJson(Map<String, Object?> json) =>
      _$ServiceDetailFromJson(json);

  final bool active;
  final List<String> appointmentTypeIds;
  final List<ServiceBranchPrice> branchPrices;
  @JsonKey(includeIfNull: true)
  final String? code;
  final BillingCurrency currency;
  @JsonKey(includeIfNull: true)
  final ServiceDental? dental;
  final int draftsAffected;
  final List<ServiceChange> history;
  final String id;
  final String name;
  @JsonKey(includeIfNull: true)
  final Money? price;
  final DateTime updatedAt;
  @JsonKey(includeIfNull: true)
  final String? updatedByName;
  final int usedCount;
  final int version;

  Map<String, Object?> toJson() => _$ServiceDetailToJson(this);
}
