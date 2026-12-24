// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'privacy_section.g.dart';

@JsonSerializable()
class PrivacySection {
  const PrivacySection({required this.paragraphs, required this.title});

  factory PrivacySection.fromJson(Map<String, Object?> json) =>
      _$PrivacySectionFromJson(json);

  final List<String> paragraphs;
  final String title;

  Map<String, Object?> toJson() => _$PrivacySectionToJson(this);
}
