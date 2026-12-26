// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';

part 'home_setup.g.dart';

@JsonSerializable()
class HomeSetup {
  const HomeSetup({
    required this.appointmentType,
    required this.doctor,
    required this.hours,
    required this.missingRates,
    required this.pricedService,
    required this.rates,
  });

  factory HomeSetup.fromJson(Map<String, Object?> json) =>
      _$HomeSetupFromJson(json);

  final bool appointmentType;
  final bool doctor;
  final bool hours;
  final List<BillingCurrency> missingRates;
  final bool pricedService;
  final bool rates;

  Map<String, Object?> toJson() => _$HomeSetupToJson(this);
}
