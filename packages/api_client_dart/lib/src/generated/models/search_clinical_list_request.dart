// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'search_clinical_list_request.g.dart';

@JsonSerializable()
class SearchClinicalListRequest {
  const SearchClinicalListRequest({
    required this.cursor,
    required this.group,
    required this.query,
    required this.special,
  });

  factory SearchClinicalListRequest.fromJson(Map<String, Object?> json) =>
      _$SearchClinicalListRequestFromJson(json);

  @JsonKey(includeIfNull: true)
  final int? cursor;
  @JsonKey(includeIfNull: true)
  final String? group;
  @JsonKey(includeIfNull: true)
  final String? query;
  final bool special;

  Map<String, Object?> toJson() => _$SearchClinicalListRequestToJson(this);
}
