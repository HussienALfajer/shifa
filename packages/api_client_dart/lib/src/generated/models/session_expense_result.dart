// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'session.dart';
import 'session_movement.dart';

part 'session_expense_result.g.dart';

@JsonSerializable()
class SessionExpenseResult {
  const SessionExpenseResult({required this.movement, required this.session});

  factory SessionExpenseResult.fromJson(Map<String, Object?> json) =>
      _$SessionExpenseResultFromJson(json);

  final SessionMovement movement;
  final Session session;

  Map<String, Object?> toJson() => _$SessionExpenseResultToJson(this);
}
