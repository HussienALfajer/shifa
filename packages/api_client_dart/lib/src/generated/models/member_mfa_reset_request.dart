// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'account_help_reason.dart';

part 'member_mfa_reset_request.g.dart';

@JsonSerializable()
class MemberMfaResetRequest {
  const MemberMfaResetRequest({required this.phone, required this.reason});

  factory MemberMfaResetRequest.fromJson(Map<String, Object?> json) =>
      _$MemberMfaResetRequestFromJson(json);

  final String phone;
  final AccountHelpReason reason;

  Map<String, Object?> toJson() => _$MemberMfaResetRequestToJson(this);
}
