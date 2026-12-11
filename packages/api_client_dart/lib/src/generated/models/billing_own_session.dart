// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_own_session_state.dart';

part 'billing_own_session.g.dart';

@JsonSerializable()
class BillingOwnSession {
  const BillingOwnSession({required this.id, required this.state});

  factory BillingOwnSession.fromJson(Map<String, Object?> json) =>
      _$BillingOwnSessionFromJson(json);

  final String id;
  final BillingOwnSessionState state;

  Map<String, Object?> toJson() => _$BillingOwnSessionToJson(this);
}
