// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'opt_in_invite.dart';
import 'sex.dart';

part 'offline_patient.g.dart';

@JsonSerializable()
class OfflinePatient {
  const OfflinePatient({
    required this.ageYears,
    required this.contactPhone,
    required this.displayName,
    required this.fileNumber,
    required this.id,
    required this.noShowCount,
    required this.optIn,
    required this.sex,
  });

  factory OfflinePatient.fromJson(Map<String, Object?> json) =>
      _$OfflinePatientFromJson(json);

  final int ageYears;
  final String contactPhone;
  final String displayName;
  final int fileNumber;
  final String id;
  final int noShowCount;
  @JsonKey(includeIfNull: true)
  final OptInInvite? optIn;
  final Sex sex;

  Map<String, Object?> toJson() => _$OfflinePatientToJson(this);
}
