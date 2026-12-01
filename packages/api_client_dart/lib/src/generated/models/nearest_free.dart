// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'nearest_free.g.dart';

@JsonSerializable()
class NearestFree {
  const NearestFree({required this.roomId, required this.start});

  factory NearestFree.fromJson(Map<String, Object?> json) =>
      _$NearestFreeFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? roomId;
  final DateTime start;

  Map<String, Object?> toJson() => _$NearestFreeToJson(this);
}
