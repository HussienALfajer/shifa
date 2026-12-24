// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'installment_reminder.dart';
import 'installment_state.dart';
import 'money.dart';

part 'installment.g.dart';

@JsonSerializable()
class Installment {
  const Installment({
    required this.amount,
    required this.dueDate,
    required this.id,
    required this.overdueDays,
    required this.paid,
    required this.reminder,
    required this.state,
  });

  factory Installment.fromJson(Map<String, Object?> json) =>
      _$InstallmentFromJson(json);

  final Money amount;
  final String dueDate;
  final String id;
  final int overdueDays;
  final Money paid;
  @JsonKey(includeIfNull: true)
  final InstallmentReminder? reminder;
  final InstallmentState state;

  Map<String, Object?> toJson() => _$InstallmentToJson(this);
}
