// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'accept_online_request.g.dart';

@JsonSerializable()
class AcceptOnlineRequest {
  const AcceptOnlineRequest({
    required this.commandId,
    required this.expectedUpdatedAt,
  });

  factory AcceptOnlineRequest.fromJson(Map<String, Object?> json) =>
      _$AcceptOnlineRequestFromJson(json);

  final String commandId;
  final DateTime expectedUpdatedAt;

  Map<String, Object?> toJson() => _$AcceptOnlineRequestToJson(this);
}
