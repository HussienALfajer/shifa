// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'privacy_section.dart';
import 'public_day.dart';

part 'privacy_text.g.dart';

@JsonSerializable()
class PrivacyText {
  const PrivacyText({
    required this.changes,
    required this.date,
    required this.sections,
    required this.version,
  });

  factory PrivacyText.fromJson(Map<String, Object?> json) =>
      _$PrivacyTextFromJson(json);

  final List<String> changes;
  final PublicDay date;
  final List<PrivacySection> sections;
  final int version;

  Map<String, Object?> toJson() => _$PrivacyTextToJson(this);
}
