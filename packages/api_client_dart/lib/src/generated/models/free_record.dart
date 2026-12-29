// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'mouth_area.dart';
import 'tooth_detail.dart';
import 'tooth_item.dart';
import 'tooth_number.dart';

part 'free_record.g.dart';

@JsonSerializable()
class FreeRecord {
  const FreeRecord({
    required this.area,
    required this.detail,
    required this.item,
    required this.recordIds,
    required this.serviceIds,
    required this.teeth,
  });

  factory FreeRecord.fromJson(Map<String, Object?> json) =>
      _$FreeRecordFromJson(json);

  @JsonKey(includeIfNull: true)
  final MouthArea? area;
  @JsonKey(includeIfNull: true)
  final ToothDetail? detail;
  final ToothItem item;
  final List<String> recordIds;
  final List<String> serviceIds;
  final List<ToothNumber> teeth;

  Map<String, Object?> toJson() => _$FreeRecordToJson(this);
}
