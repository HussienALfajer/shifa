// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'section_copied_from.dart';

part 'visit_section.g.dart';

@JsonSerializable()
class VisitSection {
  const VisitSection({
    required this.copiedFrom,
    required this.linkId,
    required this.text,
    required this.version,
  });

  factory VisitSection.fromJson(Map<String, Object?> json) =>
      _$VisitSectionFromJson(json);

  @JsonKey(includeIfNull: true)
  final SectionCopiedFrom? copiedFrom;
  final String linkId;
  final String text;
  final int version;

  Map<String, Object?> toJson() => _$VisitSectionToJson(this);
}
