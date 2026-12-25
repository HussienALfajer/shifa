// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'decline_reason.dart';
import 'my_move_state.dart';

part 'my_move.g.dart';

@JsonSerializable()
class MyMove {
  const MyMove({
    required this.decideBy,
    required this.reason,
    required this.startsAt,
    required this.state,
  });

  factory MyMove.fromJson(Map<String, Object?> json) => _$MyMoveFromJson(json);

  final DateTime decideBy;
  @JsonKey(includeIfNull: true)
  final DeclineReason? reason;
  final DateTime startsAt;
  final MyMoveState state;

  Map<String, Object?> toJson() => _$MyMoveToJson(this);
}
