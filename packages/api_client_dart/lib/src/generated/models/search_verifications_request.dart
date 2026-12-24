// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'search_verifications_request.g.dart';

@JsonSerializable()
class SearchVerificationsRequest {
  const SearchVerificationsRequest({required this.name});

  factory SearchVerificationsRequest.fromJson(Map<String, Object?> json) =>
      _$SearchVerificationsRequestFromJson(json);

  final String name;

  Map<String, Object?> toJson() => _$SearchVerificationsRequestToJson(this);
}
