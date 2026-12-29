// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'mouth_area.dart';
import 'teeth_change_how.dart';
import 'tooth_item.dart';
import 'tooth_number.dart';

part 'teeth_change.g.dart';

@JsonSerializable()
class TeethChange {
  const TeethChange({
    required this.area,
    required this.beside,
    required this.how,
    required this.item,
    required this.planned,
    required this.tooth,
  });

  factory TeethChange.fromJson(Map<String, Object?> json) =>
      _$TeethChangeFromJson(json);

  @JsonKey(includeIfNull: true)
  final MouthArea? area;
  final bool beside;
  final TeethChangeHow how;
  final ToothItem item;
  final bool planned;
  @JsonKey(includeIfNull: true)
  final ToothNumber? tooth;

  Map<String, Object?> toJson() => _$TeethChangeToJson(this);
}
