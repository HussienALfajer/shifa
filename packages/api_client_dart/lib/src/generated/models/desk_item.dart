// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';
import 'mouth_area.dart';
import 'plan_choice.dart';
import 'plan_item_booking.dart';
import 'plan_item_state.dart';
import 'tooth_number.dart';

part 'desk_item.g.dart';

@JsonSerializable()
class DeskItem {
  const DeskItem({
    required this.appointment,
    required this.area,
    required this.charged,
    required this.choice,
    required this.doneOn,
    required this.id,
    required this.minutes,
    required this.missedAt,
    required this.name,
    required this.phase,
    required this.state,
    required this.teeth,
    required this.unaccepted,
    this.before,
    this.net,
  });

  factory DeskItem.fromJson(Map<String, Object?> json) =>
      _$DeskItemFromJson(json);

  @JsonKey(includeIfNull: true)
  final PlanItemBooking? appointment;
  @JsonKey(includeIfNull: true)
  final MouthArea? area;
  @JsonKey(includeIfNull: false)
  final Money? before;
  final bool charged;
  @JsonKey(includeIfNull: true)
  final PlanChoice? choice;
  @JsonKey(includeIfNull: true)
  final String? doneOn;
  final String id;
  final int minutes;
  @JsonKey(includeIfNull: true)
  final DateTime? missedAt;
  final String name;
  @JsonKey(includeIfNull: false)
  final Money? net;
  final int phase;
  final PlanItemState state;
  final List<ToothNumber> teeth;
  final bool unaccepted;

  Map<String, Object?> toJson() => _$DeskItemToJson(this);
}
