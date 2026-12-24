// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'password_reset_request.g.dart';

@JsonSerializable()
class PasswordResetRequest {
  const PasswordResetRequest({required this.phone});

  factory PasswordResetRequest.fromJson(Map<String, Object?> json) =>
      _$PasswordResetRequestFromJson(json);

  final String phone;

  Map<String, Object?> toJson() => _$PasswordResetRequestToJson(this);
}
