// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'drug_search_request.g.dart';

@JsonSerializable()
class DrugSearchRequest {
  const DrugSearchRequest({required this.query});

  factory DrugSearchRequest.fromJson(Map<String, Object?> json) =>
      _$DrugSearchRequestFromJson(json);

  final String query;

  Map<String, Object?> toJson() => _$DrugSearchRequestToJson(this);
}
