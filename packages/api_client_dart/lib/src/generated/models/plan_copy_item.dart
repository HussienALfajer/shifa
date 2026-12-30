// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';
import 'plan_choice.dart';
import 'plan_copy_item_state.dart';
import 'plan_copy_mark.dart';
import 'plan_copy_tooth.dart';
import 'plan_item_booking.dart';

part 'plan_copy_item.g.dart';

@JsonSerializable()
class PlanCopyItem {
  const PlanCopyItem({
    required this.appointment,
    required this.before,
    required this.charged,
    required this.choice,
    required this.doneOn,
    required this.id,
    required this.mark,
    required this.mayAnswer,
    required this.name,
    required this.net,
    required this.phase,
    required this.place,
    required this.plain,
    required this.state,
    required this.teeth,
  });

  factory PlanCopyItem.fromJson(Map<String, Object?> json) =>
      _$PlanCopyItemFromJson(json);

  @JsonKey(includeIfNull: true)
  final PlanItemBooking? appointment;
  @JsonKey(includeIfNull: true)
  final Money? before;
  final bool charged;
  @JsonKey(includeIfNull: true)
  final PlanChoice? choice;
  @JsonKey(includeIfNull: true)
  final String? doneOn;
  final String id;
  @JsonKey(includeIfNull: true)
  final PlanCopyMark? mark;
  final bool mayAnswer;
  final String name;
  final Money net;
  final int phase;
  @JsonKey(includeIfNull: true)
  final String? place;
  final String plain;
  final PlanCopyItemState state;
  final List<PlanCopyTooth> teeth;

  Map<String, Object?> toJson() => _$PlanCopyItemToJson(this);
}
