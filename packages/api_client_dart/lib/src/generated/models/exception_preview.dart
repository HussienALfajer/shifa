// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'preview_appointment.dart';

part 'exception_preview.g.dart';

@JsonSerializable()
class ExceptionPreview {
  const ExceptionPreview({
    required this.affectedCount,
    required this.inactive,
    required this.items,
  });

  factory ExceptionPreview.fromJson(Map<String, Object?> json) =>
      _$ExceptionPreviewFromJson(json);

  final int affectedCount;
  final bool inactive;
  final List<PreviewAppointment> items;

  Map<String, Object?> toJson() => _$ExceptionPreviewToJson(this);
}
