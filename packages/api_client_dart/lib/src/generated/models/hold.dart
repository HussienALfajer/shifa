// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'hold_kind.dart';
import 'hold_state.dart';
import 'next_free.dart';

part 'hold.g.dart';

@JsonSerializable()
class Hold {
  const Hold({
    required this.expectedAt,
    required this.extendable,
    required this.id,
    required this.kind,
    required this.nearest,
    required this.number,
    required this.startsAt,
    required this.state,
    required this.until,
  });

  factory Hold.fromJson(Map<String, Object?> json) => _$HoldFromJson(json);

  @JsonKey(includeIfNull: true)
  final DateTime? expectedAt;
  final bool extendable;
  final String id;
  final HoldKind kind;
  final List<NextFree> nearest;
  @JsonKey(includeIfNull: true)
  final int? number;
  @JsonKey(includeIfNull: true)
  final DateTime? startsAt;
  final HoldState state;
  final DateTime until;

  Map<String, Object?> toJson() => _$HoldToJson(this);
}
