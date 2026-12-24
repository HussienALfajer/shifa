// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'rx_line_content.dart';

part 'prescription_content.g.dart';

@JsonSerializable()
class PrescriptionContent {
  const PrescriptionContent({required this.advice, required this.lines});

  factory PrescriptionContent.fromJson(Map<String, Object?> json) =>
      _$PrescriptionContentFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? advice;
  final List<RxLineContent> lines;

  Map<String, Object?> toJson() => _$PrescriptionContentToJson(this);
}
