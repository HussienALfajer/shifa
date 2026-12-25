// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'summary_field.dart';

part 'summary_change.g.dart';

@JsonSerializable()
class SummaryChange {
  const SummaryChange({
    required this.after,
    required this.before,
    required this.field,
  });

  factory SummaryChange.fromJson(Map<String, Object?> json) =>
      _$SummaryChangeFromJson(json);

  final String after;
  final String before;
  final SummaryField field;

  Map<String, Object?> toJson() => _$SummaryChangeToJson(this);
}
