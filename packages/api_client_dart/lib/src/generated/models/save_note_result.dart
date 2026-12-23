// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'visit_section.dart';

part 'save_note_result.g.dart';

@JsonSerializable()
class SaveNoteResult {
  const SaveNoteResult({
    required this.sections,
    required this.updatedAt,
    required this.version,
  });

  factory SaveNoteResult.fromJson(Map<String, Object?> json) =>
      _$SaveNoteResultFromJson(json);

  final List<VisitSection> sections;
  final DateTime updatedAt;
  final int version;

  Map<String, Object?> toJson() => _$SaveNoteResultToJson(this);
}
