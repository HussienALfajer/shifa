// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'consent_code_request.g.dart';

@JsonSerializable()
class ConsentCodeRequest {
  const ConsentCodeRequest({required this.commandId});

  factory ConsentCodeRequest.fromJson(Map<String, Object?> json) =>
      _$ConsentCodeRequestFromJson(json);

  final String commandId;

  Map<String, Object?> toJson() => _$ConsentCodeRequestToJson(this);
}
