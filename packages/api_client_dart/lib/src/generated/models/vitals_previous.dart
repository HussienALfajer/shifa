// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'vital_values.dart';

part 'vitals_previous.g.dart';

@JsonSerializable()
class VitalsPrevious {
  const VitalsPrevious({required this.takenAt, required this.values});

  factory VitalsPrevious.fromJson(Map<String, Object?> json) =>
      _$VitalsPreviousFromJson(json);

  final DateTime takenAt;
  final VitalValues values;

  Map<String, Object?> toJson() => _$VitalsPreviousToJson(this);
}
