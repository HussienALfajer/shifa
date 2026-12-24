// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'next_free_kind.dart';
import 'public_day.dart';
import 'wall_time.dart';

part 'next_free.g.dart';

@JsonSerializable()
class NextFree {
  const NextFree({
    required this.kind,
    this.date,
    this.expectedAt,
    this.nextNumber,
    this.now,
    this.openUntil,
    this.opensAt,
    this.searchedUntil,
    this.shiftId,
    this.startsAt,
  });

  factory NextFree.fromJson(Map<String, Object?> json) =>
      _$NextFreeFromJson(json);

  @JsonKey(includeIfNull: false)
  final PublicDay? date;
  @JsonKey(includeIfNull: false)
  final DateTime? expectedAt;
  final NextFreeKind kind;
  @JsonKey(includeIfNull: false)
  final int? nextNumber;
  @JsonKey(includeIfNull: false)
  final int? now;
  @JsonKey(includeIfNull: false)
  final DateTime? openUntil;
  @JsonKey(includeIfNull: false)
  final DateTime? opensAt;
  @JsonKey(includeIfNull: false)
  final PublicDay? searchedUntil;
  @JsonKey(includeIfNull: false)
  final WallTime? shiftId;
  @JsonKey(includeIfNull: false)
  final DateTime? startsAt;

  Map<String, Object?> toJson() => _$NextFreeToJson(this);
}
