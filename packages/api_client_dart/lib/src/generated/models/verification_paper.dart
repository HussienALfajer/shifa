// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'paper_kind.dart';
import 'paper_state.dart';

part 'verification_paper.g.dart';

@JsonSerializable()
class VerificationPaper {
  const VerificationPaper({
    required this.kind,
    required this.note,
    required this.state,
    required this.uploadedAt,
  });

  factory VerificationPaper.fromJson(Map<String, Object?> json) =>
      _$VerificationPaperFromJson(json);

  final PaperKind kind;
  @JsonKey(includeIfNull: true)
  final String? note;
  final PaperState state;
  @JsonKey(includeIfNull: true)
  final DateTime? uploadedAt;

  Map<String, Object?> toJson() => _$VerificationPaperToJson(this);
}
