// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'service_active_filter.dart';

part 'service_search_request.g.dart';

@JsonSerializable()
class ServiceSearchRequest {
  const ServiceSearchRequest({
    this.active,
    this.cursor,
    this.dental,
    this.limit,
    this.text,
  });

  factory ServiceSearchRequest.fromJson(Map<String, Object?> json) =>
      _$ServiceSearchRequestFromJson(json);

  @JsonKey(includeIfNull: false)
  final ServiceActiveFilter? active;
  @JsonKey(includeIfNull: false)
  final String? cursor;
  @JsonKey(includeIfNull: false)
  final bool? dental;
  @JsonKey(includeIfNull: false)
  final int? limit;
  @JsonKey(includeIfNull: false)
  final String? text;

  Map<String, Object?> toJson() => _$ServiceSearchRequestToJson(this);
}
