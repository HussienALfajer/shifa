// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'report_prefill_section.g.dart';

@JsonSerializable()
class ReportPrefillSection {
  const ReportPrefillSection({required this.linkId, required this.text});

  factory ReportPrefillSection.fromJson(Map<String, Object?> json) =>
      _$ReportPrefillSectionFromJson(json);

  final String linkId;
  final String text;

  Map<String, Object?> toJson() => _$ReportPrefillSectionToJson(this);
}
