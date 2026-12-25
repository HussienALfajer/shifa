// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'release.dart';

part 'sent_summary.g.dart';

@JsonSerializable()
class SentSummary {
  const SentSummary({
    required this.followUp,
    required this.found,
    required this.release,
    required this.todo,
  });

  factory SentSummary.fromJson(Map<String, Object?> json) =>
      _$SentSummaryFromJson(json);

  final String followUp;
  final String found;
  final Release release;
  final String todo;

  Map<String, Object?> toJson() => _$SentSummaryToJson(this);
}
