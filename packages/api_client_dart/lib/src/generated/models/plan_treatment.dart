// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';
import 'service_dental.dart';
import 'service_price_source.dart';

part 'plan_treatment.g.dart';

@JsonSerializable()
class PlanTreatment {
  const PlanTreatment({
    required this.dental,
    required this.name,
    required this.serviceId,
    this.price,
    this.priceSource,
  });

  factory PlanTreatment.fromJson(Map<String, Object?> json) =>
      _$PlanTreatmentFromJson(json);

  final ServiceDental dental;
  final String name;
  @JsonKey(includeIfNull: false)
  final Money? price;
  @JsonKey(includeIfNull: false)
  final ServicePriceSource? priceSource;
  final String serviceId;

  Map<String, Object?> toJson() => _$PlanTreatmentToJson(this);
}
