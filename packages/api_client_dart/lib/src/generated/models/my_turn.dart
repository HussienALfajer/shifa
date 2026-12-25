// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'my_turn_state.dart';

part 'my_turn.g.dart';

@JsonSerializable()
class MyTurn {
  const MyTurn({
    required this.ahead,
    required this.aheadEstimated,
    required this.delayMinutes,
    required this.expectedAt,
    required this.now,
    required this.startsAt,
    required this.state,
    required this.yours,
  });

  factory MyTurn.fromJson(Map<String, Object?> json) => _$MyTurnFromJson(json);

  @JsonKey(includeIfNull: true)
  final int? ahead;
  final bool aheadEstimated;
  @JsonKey(includeIfNull: true)
  final int? delayMinutes;
  @JsonKey(includeIfNull: true)
  final DateTime? expectedAt;
  @JsonKey(includeIfNull: true)
  final int? now;
  final DateTime startsAt;
  final MyTurnState state;
  @JsonKey(includeIfNull: true)
  final int? yours;

  Map<String, Object?> toJson() => _$MyTurnToJson(this);
}
