// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'merge_stamps.g.dart';

@JsonSerializable()
class MergeStamps {
  const MergeStamps({required this.keep, required this.other});

  factory MergeStamps.fromJson(Map<String, Object?> json) =>
      _$MergeStampsFromJson(json);

  final DateTime keep;
  final DateTime other;

  Map<String, Object?> toJson() => _$MergeStampsToJson(this);
}
