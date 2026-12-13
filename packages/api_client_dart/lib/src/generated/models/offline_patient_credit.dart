// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';

part 'offline_patient_credit.g.dart';

@JsonSerializable()
class OfflinePatientCredit {
  const OfflinePatientCredit({required this.credit, required this.patientId});

  factory OfflinePatientCredit.fromJson(Map<String, Object?> json) =>
      _$OfflinePatientCreditFromJson(json);

  final Money credit;
  final String patientId;

  Map<String, Object?> toJson() => _$OfflinePatientCreditToJson(this);
}
