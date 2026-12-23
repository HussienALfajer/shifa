// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'vital_name.dart';

part 'vital_limit.g.dart';

@JsonSerializable()
class VitalLimit {
  const VitalLimit({
    required this.max,
    required this.min,
    required this.scale,
    required this.vital,
  });

  factory VitalLimit.fromJson(Map<String, Object?> json) =>
      _$VitalLimitFromJson(json);

  final String max;
  final String min;
  final int scale;
  final VitalName vital;

  Map<String, Object?> toJson() => _$VitalLimitToJson(this);
}
