// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'found_clinic.dart';
import 'found_doctor.dart';

part 'doctor_search_result.g.dart';

@JsonSerializable()
class DoctorSearchResult {
  const DoctorSearchResult({
    required this.clinics,
    required this.doctors,
    required this.nextCursor,
    required this.total,
  });

  factory DoctorSearchResult.fromJson(Map<String, Object?> json) =>
      _$DoctorSearchResultFromJson(json);

  final List<FoundClinic> clinics;
  final List<FoundDoctor> doctors;
  @JsonKey(includeIfNull: true)
  final String? nextCursor;
  final int total;

  Map<String, Object?> toJson() => _$DoctorSearchResultToJson(this);
}
