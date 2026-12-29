// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'consent_kind.dart';
import 'tooth_kind.dart';
import 'treatment_fit.dart';
import 'treatment_per.dart';

part 'service_dental_input.g.dart';

@JsonSerializable()
class ServiceDentalInput {
  const ServiceDentalInput({
    required this.consentKind,
    required this.fits,
    required this.lab,
    required this.minutes,
    required this.nameEn,
    required this.per,
    required this.plain,
    required this.teeth,
  });

  factory ServiceDentalInput.fromJson(Map<String, Object?> json) =>
      _$ServiceDentalInputFromJson(json);

  @JsonKey(includeIfNull: true)
  final ConsentKind? consentKind;
  final List<TreatmentFit> fits;
  final bool lab;
  final int minutes;
  @JsonKey(includeIfNull: true)
  final String? nameEn;
  final TreatmentPer per;
  final String plain;
  final List<ToothKind> teeth;

  Map<String, Object?> toJson() => _$ServiceDentalInputToJson(this);
}
