// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'offline_conflict_code.dart';
import 'offline_conflict_detail.dart';

part 'offline_conflict.g.dart';

@JsonSerializable()
class OfflineConflict {
  const OfflineConflict({required this.code, required this.detail});

  factory OfflineConflict.fromJson(Map<String, Object?> json) =>
      _$OfflineConflictFromJson(json);

  final OfflineConflictCode code;
  final OfflineConflictDetail detail;

  Map<String, Object?> toJson() => _$OfflineConflictToJson(this);
}
