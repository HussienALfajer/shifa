// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'clinical_action.dart';
import 'document_head.dart';
import 'prescription_draft.dart';

part 'visit_prescription.g.dart';

@JsonSerializable()
class VisitPrescription {
  const VisitPrescription({
    required this.allowed,
    required this.document,
    required this.draft,
    required this.drugs,
  });

  factory VisitPrescription.fromJson(Map<String, Object?> json) =>
      _$VisitPrescriptionFromJson(json);

  final List<ClinicalAction> allowed;
  @JsonKey(includeIfNull: true)
  final DocumentHead? document;
  @JsonKey(includeIfNull: true)
  final PrescriptionDraft? draft;
  final List<String> drugs;

  Map<String, Object?> toJson() => _$VisitPrescriptionToJson(this);
}
