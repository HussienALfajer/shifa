// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'tooth_end_kind.dart';
import 'tooth_surface.dart';

part 'tooth_event_end.g.dart';

@JsonSerializable()
class ToothEventEnd {
  const ToothEventEnd({
    required this.byRecordId,
    required this.how,
    required this.reason,
    required this.surfaces,
  });

  factory ToothEventEnd.fromJson(Map<String, Object?> json) =>
      _$ToothEventEndFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? byRecordId;
  final ToothEndKind how;
  @JsonKey(includeIfNull: true)
  final String? reason;
  @JsonKey(includeIfNull: true)
  final List<ToothSurface>? surfaces;

  Map<String, Object?> toJson() => _$ToothEventEndToJson(this);
}
