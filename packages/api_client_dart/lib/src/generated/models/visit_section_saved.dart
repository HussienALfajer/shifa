// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'noted_tooth_record.dart';

part 'visit_section_saved.g.dart';

@JsonSerializable()
class VisitSectionSaved {
  const VisitSectionSaved({
    required this.byName,
    required this.dentalRecords,
    required this.savedAt,
    required this.text,
    required this.version,
  });

  factory VisitSectionSaved.fromJson(Map<String, Object?> json) =>
      _$VisitSectionSavedFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? byName;
  final List<NotedToothRecord> dentalRecords;
  @JsonKey(includeIfNull: true)
  final DateTime? savedAt;
  final String text;
  final int version;

  Map<String, Object?> toJson() => _$VisitSectionSavedToJson(this);
}
