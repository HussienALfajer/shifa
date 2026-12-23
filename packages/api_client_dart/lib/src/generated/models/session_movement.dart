// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'money.dart';
import 'movement_photo.dart';
import 'session_movement_kind.dart';

part 'session_movement.g.dart';

@JsonSerializable()
class SessionMovement {
  const SessionMovement({
    required this.at,
    required this.byName,
    required this.categoryId,
    required this.currency,
    required this.id,
    required this.kind,
    required this.nonCash,
    required this.note,
    required this.photo,
    required this.ref,
    this.amount,
  });

  factory SessionMovement.fromJson(Map<String, Object?> json) =>
      _$SessionMovementFromJson(json);

  @JsonKey(includeIfNull: false)
  final Money? amount;
  final DateTime at;
  @JsonKey(includeIfNull: true)
  final String? byName;
  @JsonKey(includeIfNull: true)
  final String? categoryId;
  final BillingCurrency currency;
  final String id;
  final SessionMovementKind kind;
  final bool nonCash;
  @JsonKey(includeIfNull: true)
  final String? note;
  @JsonKey(includeIfNull: true)
  final MovementPhoto? photo;
  @JsonKey(includeIfNull: true)
  final String? ref;

  Map<String, Object?> toJson() => _$SessionMovementToJson(this);
}
