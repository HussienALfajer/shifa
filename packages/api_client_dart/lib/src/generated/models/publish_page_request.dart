// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'typed_address.dart';

part 'publish_page_request.g.dart';

@JsonSerializable()
class PublishPageRequest {
  const PublishPageRequest({
    required this.commandId,
    required this.expectVersion,
    this.address,
  });

  factory PublishPageRequest.fromJson(Map<String, Object?> json) =>
      _$PublishPageRequestFromJson(json);

  @JsonKey(includeIfNull: false)
  final TypedAddress? address;
  final String commandId;
  final int expectVersion;

  Map<String, Object?> toJson() => _$PublishPageRequestToJson(this);
}
