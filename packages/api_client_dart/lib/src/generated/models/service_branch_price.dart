// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';

part 'service_branch_price.g.dart';

@JsonSerializable()
class ServiceBranchPrice {
  const ServiceBranchPrice({required this.branchId, required this.price});

  factory ServiceBranchPrice.fromJson(Map<String, Object?> json) =>
      _$ServiceBranchPriceFromJson(json);

  final String branchId;
  final Money price;

  Map<String, Object?> toJson() => _$ServiceBranchPriceToJson(this);
}
