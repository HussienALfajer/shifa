// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'account_help_reason.dart';

part 'owner_action_request.g.dart';

@JsonSerializable()
class OwnerActionRequest {
  const OwnerActionRequest({required this.membershipId, required this.reason});

  factory OwnerActionRequest.fromJson(Map<String, Object?> json) =>
      _$OwnerActionRequestFromJson(json);

  final String membershipId;
  final AccountHelpReason reason;

  Map<String, Object?> toJson() => _$OwnerActionRequestToJson(this);
}
