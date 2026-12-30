// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'attachment_summary.dart';
import 'dental_diagnosis_list.dart';
import 'dentition.dart';
import 'dentition_by.dart';
import 'mouth_dentition.dart';
import 'mouth_merge.dart';
import 'mouth_settlement.dart';
import 'mouth_writing.dart';
import 'tooth_consent.dart';
import 'tooth_diagnosis.dart';
import 'tooth_note.dart';
import 'tooth_number.dart';
import 'tooth_question.dart';
import 'tooth_record.dart';
import 'tooth_version.dart';
import 'work_without_consent.dart';

part 'mouth.g.dart';

@JsonSerializable()
class Mouth {
  const Mouth({
    required this.ageYears,
    required this.consents,
    required this.dentition,
    required this.dentitionBy,
    required this.dentitions,
    required this.diagnoses,
    required this.diagnosisList,
    required this.mayPrint,
    required this.merges,
    required this.milkTeeth,
    required this.notes,
    required this.patientId,
    required this.photos,
    required this.records,
    required this.settle,
    required this.settlements,
    required this.timeZone,
    required this.today,
    required this.versions,
    required this.withoutConsent,
    required this.writing,
  });

  factory Mouth.fromJson(Map<String, Object?> json) => _$MouthFromJson(json);

  final int ageYears;
  final List<ToothConsent> consents;
  final Dentition dentition;
  final DentitionBy dentitionBy;
  final List<MouthDentition> dentitions;
  final List<ToothDiagnosis> diagnoses;
  @JsonKey(includeIfNull: true)
  final DentalDiagnosisList? diagnosisList;
  final bool mayPrint;
  final List<MouthMerge> merges;
  final List<ToothNumber> milkTeeth;
  final List<ToothNote> notes;
  final String patientId;
  final List<AttachmentSummary> photos;
  final List<ToothRecord> records;
  final List<ToothQuestion> settle;
  final List<MouthSettlement> settlements;
  final String timeZone;
  final String today;
  final List<ToothVersion> versions;
  final List<WorkWithoutConsent> withoutConsent;
  @JsonKey(includeIfNull: true)
  final MouthWriting? writing;

  Map<String, Object?> toJson() => _$MouthToJson(this);
}
