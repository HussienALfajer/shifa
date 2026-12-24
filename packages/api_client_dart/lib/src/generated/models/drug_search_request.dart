// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'drug_search_request.g.dart';

@JsonSerializable()
class DrugSearchRequest {
  const DrugSearchRequest({required this.query, this.prescriptionId});

  factory DrugSearchRequest.fromJson(Map<String, Object?> json) =>
      _$DrugSearchRequestFromJson(json);

  @JsonKey(includeIfNull: false)
  final String? prescriptionId;
  final String query;

  Map<String, Object?> toJson() => _$DrugSearchRequestToJson(this);
}
