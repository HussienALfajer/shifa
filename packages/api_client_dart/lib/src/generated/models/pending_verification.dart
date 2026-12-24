// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'pending_state.dart';
import 'verification_details.dart';

part 'pending_verification.g.dart';

@JsonSerializable()
class PendingVerification {
  const PendingVerification({
    required this.details,
    required this.sentAt,
    required this.state,
  });

  factory PendingVerification.fromJson(Map<String, Object?> json) =>
      _$PendingVerificationFromJson(json);

  final VerificationDetails details;
  final DateTime sentAt;
  final PendingState state;

  Map<String, Object?> toJson() => _$PendingVerificationToJson(this);
}
