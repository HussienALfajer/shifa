// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'section_copied_from.dart';

part 'previous_section.g.dart';

@JsonSerializable()
class PreviousSection {
  const PreviousSection({required this.copiedFrom, required this.text});

  factory PreviousSection.fromJson(Map<String, Object?> json) =>
      _$PreviousSectionFromJson(json);

  final SectionCopiedFrom copiedFrom;
  final String text;

  Map<String, Object?> toJson() => _$PreviousSectionToJson(this);
}
