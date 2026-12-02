// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'screen_next_shift.g.dart';

@JsonSerializable()
class ScreenNextShift {
  const ScreenNextShift({required this.label, required this.startsAt});

  factory ScreenNextShift.fromJson(Map<String, Object?> json) =>
      _$ScreenNextShiftFromJson(json);

  final String label;
  final DateTime startsAt;

  Map<String, Object?> toJson() => _$ScreenNextShiftToJson(this);
}
