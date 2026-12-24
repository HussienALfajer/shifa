// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'clinical_action.dart';
import 'frozen_field.dart';
import 'leave_overlap.dart';
import 'leave_span.dart';
import 'replaced_document.dart';
import 'report_answer.dart';
import 'report_kind.dart';
import 'report_prefill.dart';
import 'report_template.dart';
import 'report_visit.dart';
import 'report_warning.dart';

part 'report_draft.g.dart';

@JsonSerializable()
class ReportDraft {
  const ReportDraft({
    required this.allowed,
    required this.answers,
    required this.customFields,
    required this.id,
    required this.kind,
    required this.leave,
    required this.missing,
    required this.overlaps,
    required this.patientId,
    required this.prefill,
    required this.replaces,
    required this.template,
    required this.updatedAt,
    required this.version,
    required this.visit,
    required this.warnings,
  });

  factory ReportDraft.fromJson(Map<String, Object?> json) =>
      _$ReportDraftFromJson(json);

  final List<ClinicalAction> allowed;
  final List<ReportAnswer> answers;
  final List<FrozenField> customFields;
  final String id;
  final ReportKind kind;
  @JsonKey(includeIfNull: true)
  final LeaveSpan? leave;
  final List<String> missing;
  final List<LeaveOverlap> overlaps;
  final String patientId;
  final ReportPrefill prefill;
  @JsonKey(includeIfNull: true)
  final ReplacedDocument? replaces;
  final ReportTemplate template;
  final DateTime updatedAt;
  final int version;
  @JsonKey(includeIfNull: true)
  final ReportVisit? visit;
  final List<ReportWarning> warnings;

  Map<String, Object?> toJson() => _$ReportDraftToJson(this);
}
