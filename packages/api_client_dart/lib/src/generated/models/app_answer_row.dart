// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'app_answer_item.dart';
import 'app_answer_patient.dart';
import 'plan_guardian.dart';
import 'plan_item_booking.dart';

part 'app_answer_row.g.dart';

@JsonSerializable()
class AppAnswerRow {
  const AppAnswerRow({
    required this.asked,
    required this.at,
    required this.branchId,
    required this.guardian,
    required this.id,
    required this.no,
    required this.open,
    required this.patient,
    required this.phone,
    required this.planId,
    required this.takesBack,
    required this.whole,
    required this.yes,
  });

  factory AppAnswerRow.fromJson(Map<String, Object?> json) =>
      _$AppAnswerRowFromJson(json);

  final int asked;
  final DateTime at;
  final String branchId;
  @JsonKey(includeIfNull: true)
  final PlanGuardian? guardian;
  final String id;
  final List<AppAnswerItem> no;
  final List<AppAnswerItem> open;
  final AppAnswerPatient patient;
  @JsonKey(includeIfNull: true)
  final String? phone;
  final String planId;
  @JsonKey(includeIfNull: true)
  final PlanItemBooking? takesBack;
  final bool whole;
  final List<AppAnswerItem> yes;

  Map<String, Object?> toJson() => _$AppAnswerRowToJson(this);
}
