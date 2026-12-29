// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'issued_document.dart';
import 'patient_app_account.dart';
import 'released_attachment.dart';
import 'released_teeth.dart';
import 'sent_summary.dart';

part 'visit_release.g.dart';

@JsonSerializable()
class VisitRelease {
  const VisitRelease({
    required this.account,
    required this.addendumAfter,
    required this.attachments,
    required this.documents,
    required this.older,
    required this.summary,
    required this.teeth,
  });

  factory VisitRelease.fromJson(Map<String, Object?> json) =>
      _$VisitReleaseFromJson(json);

  final PatientAppAccount account;
  @JsonKey(includeIfNull: true)
  final DateTime? addendumAfter;
  final List<ReleasedAttachment> attachments;
  final List<IssuedDocument> documents;
  final List<IssuedDocument> older;
  @JsonKey(includeIfNull: true)
  final SentSummary? summary;
  @JsonKey(includeIfNull: true)
  final ReleasedTeeth? teeth;

  Map<String, Object?> toJson() => _$VisitReleaseToJson(this);
}
