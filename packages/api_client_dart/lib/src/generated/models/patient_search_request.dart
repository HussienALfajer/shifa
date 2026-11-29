// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'patient_search_request.g.dart';

@JsonSerializable()
class PatientSearchRequest {
  const PatientSearchRequest({
    required this.term,
    this.excludeId,
    this.forMerge,
    this.includeArchived,
  });

  factory PatientSearchRequest.fromJson(Map<String, Object?> json) =>
      _$PatientSearchRequestFromJson(json);

  @JsonKey(includeIfNull: false)
  final String? excludeId;
  @JsonKey(includeIfNull: false)
  final bool? forMerge;
  @JsonKey(includeIfNull: false)
  final bool? includeArchived;
  final String term;

  Map<String, Object?> toJson() => _$PatientSearchRequestToJson(this);
}
