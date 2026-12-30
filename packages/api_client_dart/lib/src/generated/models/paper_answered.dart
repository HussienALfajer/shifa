// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'plan_copy.dart';
import 'still_booked.dart';

part 'paper_answered.g.dart';

@JsonSerializable()
class PaperAnswered {
  const PaperAnswered({required this.plan, required this.stillBooked});

  factory PaperAnswered.fromJson(Map<String, Object?> json) =>
      _$PaperAnsweredFromJson(json);

  final PlanCopy plan;
  final List<StillBooked> stillBooked;

  Map<String, Object?> toJson() => _$PaperAnsweredToJson(this);
}
