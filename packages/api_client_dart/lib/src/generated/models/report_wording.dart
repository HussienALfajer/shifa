// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'report_wording.g.dart';

@JsonSerializable()
class ReportWording {
  const ReportWording({
    required this.field,
    required this.id,
    required this.text,
  });

  factory ReportWording.fromJson(Map<String, Object?> json) =>
      _$ReportWordingFromJson(json);

  final String field;
  final String id;
  final String text;

  Map<String, Object?> toJson() => _$ReportWordingToJson(this);
}
