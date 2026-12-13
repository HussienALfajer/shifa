// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'equivalents.dart';
import 'money.dart';

part 'patient_credit.g.dart';

@JsonSerializable()
class PatientCredit {
  const PatientCredit({
    required this.amount,
    required this.equivalents,
    required this.since,
  });

  factory PatientCredit.fromJson(Map<String, Object?> json) =>
      _$PatientCreditFromJson(json);

  final Money amount;
  final Equivalents equivalents;
  @JsonKey(includeIfNull: true)
  final DateTime? since;

  Map<String, Object?> toJson() => _$PatientCreditToJson(this);
}
