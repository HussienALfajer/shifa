// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'held_record.g.dart';

@JsonSerializable()
class HeldRecord {
  const HeldRecord({
    required this.planId,
    required this.planName,
    required this.recordId,
  });

  factory HeldRecord.fromJson(Map<String, Object?> json) =>
      _$HeldRecordFromJson(json);

  final String planId;
  final String planName;
  final String recordId;

  Map<String, Object?> toJson() => _$HeldRecordToJson(this);
}
