// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'web_deletion_request.g.dart';

@JsonSerializable()
class WebDeletionRequest {
  const WebDeletionRequest({required this.phone});

  factory WebDeletionRequest.fromJson(Map<String, Object?> json) =>
      _$WebDeletionRequestFromJson(json);

  final String phone;

  Map<String, Object?> toJson() => _$WebDeletionRequestToJson(this);
}
