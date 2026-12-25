// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'decline_reason.dart';

part 'decline_online_request.g.dart';

@JsonSerializable()
class DeclineOnlineRequest {
  const DeclineOnlineRequest({
    required this.commandId,
    required this.expectedUpdatedAt,
    required this.reason,
  });

  factory DeclineOnlineRequest.fromJson(Map<String, Object?> json) =>
      _$DeclineOnlineRequestFromJson(json);

  final String commandId;
  final DateTime expectedUpdatedAt;
  final DeclineReason reason;

  Map<String, Object?> toJson() => _$DeclineOnlineRequestToJson(this);
}
