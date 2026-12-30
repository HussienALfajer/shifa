// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'consent_paper.dart';
import 'document_kind.dart';
import 'document_mark.dart';
import 'document_number.dart';
import 'document_template.dart';
import 'frozen_clinic.dart';
import 'frozen_doctor.dart';
import 'frozen_field.dart';
import 'frozen_patient.dart';
import 'mouth_copy.dart';
import 'plan_paper.dart';
import 'prescription_content.dart';
import 'print_layout.dart';
import 'report_content.dart';
import 'signing_choice.dart';

part 'page_data.g.dart';

@JsonSerializable()
class PageData {
  const PageData({
    required this.clinic,
    required this.consent,
    required this.content,
    required this.customFields,
    required this.diagnosis,
    required this.doctor,
    required this.issuedOn,
    required this.kind,
    required this.layout,
    required this.layoutVersion,
    required this.mark,
    required this.mouth,
    required this.number,
    required this.offer,
    required this.patient,
    required this.replacesNumber,
    required this.report,
    required this.signing,
    required this.stamped,
    required this.template,
    required this.timeZone,
  });

  factory PageData.fromJson(Map<String, Object?> json) =>
      _$PageDataFromJson(json);

  final FrozenClinic clinic;
  @JsonKey(includeIfNull: true)
  final ConsentPaper? consent;
  final PrescriptionContent content;
  final List<FrozenField> customFields;
  @JsonKey(includeIfNull: true)
  final String? diagnosis;
  final FrozenDoctor doctor;
  final String issuedOn;
  final DocumentKind kind;
  final PrintLayout layout;
  final int layoutVersion;
  @JsonKey(includeIfNull: true)
  final DocumentMark? mark;
  @JsonKey(includeIfNull: true)
  final MouthCopy? mouth;
  @JsonKey(includeIfNull: true)
  final DocumentNumber? number;
  @JsonKey(includeIfNull: true)
  final PlanPaper? offer;
  final FrozenPatient patient;
  @JsonKey(includeIfNull: true)
  final DocumentNumber? replacesNumber;
  @JsonKey(includeIfNull: true)
  final ReportContent? report;
  final SigningChoice signing;
  final bool stamped;
  final DocumentTemplate template;
  final String timeZone;

  Map<String, Object?> toJson() => _$PageDataToJson(this);
}
