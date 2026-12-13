// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'session_state.dart';

part 'offline_session.g.dart';

@JsonSerializable()
class OfflineSession {
  const OfflineSession({
    required this.branchDay,
    required this.branchId,
    required this.currencies,
    required this.id,
    required this.openedAt,
    required this.state,
  });

  factory OfflineSession.fromJson(Map<String, Object?> json) =>
      _$OfflineSessionFromJson(json);

  final String branchDay;
  final String branchId;
  final List<BillingCurrency> currencies;
  final String id;
  final DateTime openedAt;
  final SessionState state;

  Map<String, Object?> toJson() => _$OfflineSessionToJson(this);
}
