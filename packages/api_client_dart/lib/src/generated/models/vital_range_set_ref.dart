// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'vital_range_set_source.dart';

part 'vital_range_set_ref.g.dart';

@JsonSerializable()
class VitalRangeSetRef {
  const VitalRangeSetRef({required this.source, required this.version});

  factory VitalRangeSetRef.fromJson(Map<String, Object?> json) =>
      _$VitalRangeSetRefFromJson(json);

  final VitalRangeSetSource source;
  final String version;

  Map<String, Object?> toJson() => _$VitalRangeSetRefToJson(this);
}
