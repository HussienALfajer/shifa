// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'opt_in_state.dart';

part 'opt_in.g.dart';

@JsonSerializable()
class OptIn {
  const OptIn({
    required this.charts,
    required this.phoneVerifiedAt,
    required this.since,
    required this.state,
  });

  factory OptIn.fromJson(Map<String, Object?> json) => _$OptInFromJson(json);

  final int charts;
  @JsonKey(includeIfNull: true)
  final DateTime? phoneVerifiedAt;
  @JsonKey(includeIfNull: true)
  final DateTime? since;
  final OptInState state;

  Map<String, Object?> toJson() => _$OptInToJson(this);
}
