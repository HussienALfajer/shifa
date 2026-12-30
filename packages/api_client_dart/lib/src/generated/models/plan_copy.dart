// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'document_number.dart';
import 'plan_copy_item.dart';
import 'plan_copy_state.dart';
import 'plan_copy_total.dart';
import 'plan_copy_why_not.dart';
import 'plan_phase.dart';

part 'plan_copy.g.dart';

@JsonSerializable()
class PlanCopy {
  const PlanCopy({
    required this.again,
    required this.answersVersion,
    required this.clinicName,
    required this.doctorName,
    required this.items,
    required this.mayAnswer,
    required this.offerNumber,
    required this.phases,
    required this.state,
    required this.totals,
    required this.validUntil,
    required this.whyNot,
  });

  factory PlanCopy.fromJson(Map<String, Object?> json) =>
      _$PlanCopyFromJson(json);

  final bool again;
  final int answersVersion;
  final String clinicName;
  final String doctorName;
  final List<PlanCopyItem> items;
  final bool mayAnswer;
  final DocumentNumber offerNumber;
  final List<PlanPhase> phases;
  final PlanCopyState state;
  final List<PlanCopyTotal> totals;
  final String validUntil;
  @JsonKey(includeIfNull: true)
  final PlanCopyWhyNot? whyNot;

  Map<String, Object?> toJson() => _$PlanCopyToJson(this);
}
