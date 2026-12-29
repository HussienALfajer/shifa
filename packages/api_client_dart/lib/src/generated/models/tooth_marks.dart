// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'mouth_bridge.dart';
import 'mouth_gap.dart';
import 'tooth_surface.dart';

part 'tooth_marks.g.dart';

@JsonSerializable()
class ToothMarks {
  const ToothMarks({
    required this.bridge,
    required this.canal,
    required this.canalPlan,
    required this.caries,
    required this.crown,
    required this.crownPlan,
    required this.fill,
    required this.gone,
    required this.implant,
    required this.implantPlan,
    required this.out,
    required this.planFill,
    required this.pontic,
  });

  factory ToothMarks.fromJson(Map<String, Object?> json) =>
      _$ToothMarksFromJson(json);

  @JsonKey(includeIfNull: true)
  final MouthBridge? bridge;
  final bool canal;
  final bool canalPlan;
  final List<ToothSurface> caries;
  final bool crown;
  final bool crownPlan;
  final List<ToothSurface> fill;
  @JsonKey(includeIfNull: true)
  final MouthGap? gone;
  final bool implant;
  final bool implantPlan;
  final bool out;
  final List<ToothSurface> planFill;
  final bool pontic;

  Map<String, Object?> toJson() => _$ToothMarksToJson(this);
}
