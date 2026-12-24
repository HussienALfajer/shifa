// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'prescription_draft.g.dart';

@JsonSerializable()
class PrescriptionDraft {
  const PrescriptionDraft({
    required this.id,
    required this.lineCount,
    required this.updatedAt,
  });

  factory PrescriptionDraft.fromJson(Map<String, Object?> json) =>
      _$PrescriptionDraftFromJson(json);

  final String id;
  final int lineCount;
  final DateTime updatedAt;

  Map<String, Object?> toJson() => _$PrescriptionDraftToJson(this);
}
