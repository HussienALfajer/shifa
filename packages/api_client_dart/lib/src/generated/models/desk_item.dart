// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';
import 'mouth_area.dart';
import 'plan_choice.dart';
import 'plan_item_state.dart';
import 'tooth_number.dart';

part 'desk_item.g.dart';

@JsonSerializable()
class DeskItem {
  const DeskItem({
    required this.area,
    required this.choice,
    required this.id,
    required this.minutes,
    required this.name,
    required this.phase,
    required this.state,
    required this.teeth,
    this.net,
  });

  factory DeskItem.fromJson(Map<String, Object?> json) =>
      _$DeskItemFromJson(json);

  @JsonKey(includeIfNull: true)
  final MouthArea? area;
  @JsonKey(includeIfNull: true)
  final PlanChoice? choice;
  final String id;
  final int minutes;
  final String name;
  @JsonKey(includeIfNull: false)
  final Money? net;
  final int phase;
  final PlanItemState state;
  final List<ToothNumber> teeth;

  Map<String, Object?> toJson() => _$DeskItemToJson(this);
}
