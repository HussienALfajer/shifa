// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'consent_write_request.g.dart';

@JsonSerializable()
class ConsentWriteRequest {
  const ConsentWriteRequest({
    required this.commandId,
    required this.expectVersion,
  });

  factory ConsentWriteRequest.fromJson(Map<String, Object?> json) =>
      _$ConsentWriteRequestFromJson(json);

  final String commandId;
  final int expectVersion;

  Map<String, Object?> toJson() => _$ConsentWriteRequestToJson(this);
}
