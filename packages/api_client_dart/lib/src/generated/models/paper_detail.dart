// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'mouth_copy.dart';
import 'my_paper_kind.dart';
import 'my_paper_state.dart';
import 'paper_file.dart';
import 'paper_line.dart';
import 'paper_mark.dart';
import 'paper_summary.dart';
import 'plan_copy.dart';

part 'paper_detail.g.dart';

@JsonSerializable()
class PaperDetail {
  const PaperDetail({
    required this.clinicName,
    required this.clinicPhone,
    required this.date,
    required this.doctorName,
    required this.editedAt,
    required this.file,
    required this.id,
    required this.isNew,
    required this.kind,
    required this.lines,
    required this.linkId,
    required this.mark,
    required this.mouth,
    required this.number,
    required this.personId,
    required this.plan,
    required this.replacedBy,
    required this.state,
    required this.summary,
    required this.title,
  });

  factory PaperDetail.fromJson(Map<String, Object?> json) =>
      _$PaperDetailFromJson(json);

  final String clinicName;
  @JsonKey(includeIfNull: true)
  final String? clinicPhone;
  final String date;
  @JsonKey(includeIfNull: true)
  final String? doctorName;
  @JsonKey(includeIfNull: true)
  final DateTime? editedAt;
  @JsonKey(includeIfNull: true)
  final PaperFile? file;
  final String id;
  final bool isNew;
  final MyPaperKind kind;
  final List<PaperLine> lines;
  final String linkId;
  @JsonKey(includeIfNull: true)
  final PaperMark? mark;
  @JsonKey(includeIfNull: true)
  final MouthCopy? mouth;
  @JsonKey(includeIfNull: true)
  final String? number;
  final String personId;
  @JsonKey(includeIfNull: true)
  final PlanCopy? plan;
  @JsonKey(includeIfNull: true)
  final String? replacedBy;
  final MyPaperState state;
  @JsonKey(includeIfNull: true)
  final PaperSummary? summary;
  @JsonKey(includeIfNull: true)
  final String? title;

  Map<String, Object?> toJson() => _$PaperDetailToJson(this);
}
