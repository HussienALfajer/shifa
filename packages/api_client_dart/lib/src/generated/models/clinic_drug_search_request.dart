// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'clinic_drug_state.dart';

part 'clinic_drug_search_request.g.dart';

@JsonSerializable()
class ClinicDrugSearchRequest {
  const ClinicDrugSearchRequest({
    required this.cursor,
    required this.query,
    required this.state,
  });

  factory ClinicDrugSearchRequest.fromJson(Map<String, Object?> json) =>
      _$ClinicDrugSearchRequestFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? cursor;
  @JsonKey(includeIfNull: true)
  final String? query;
  final ClinicDrugState state;

  Map<String, Object?> toJson() => _$ClinicDrugSearchRequestToJson(this);
}
