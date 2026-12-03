// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'offline_type.g.dart';

@JsonSerializable()
class OfflineType {
  const OfflineType({
    required this.durationMinutes,
    required this.id,
    required this.name,
  });

  factory OfflineType.fromJson(Map<String, Object?> json) =>
      _$OfflineTypeFromJson(json);

  final int durationMinutes;
  final String id;
  final String name;

  Map<String, Object?> toJson() => _$OfflineTypeToJson(this);
}
