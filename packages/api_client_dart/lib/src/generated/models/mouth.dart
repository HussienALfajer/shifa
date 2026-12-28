// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'dentition.dart';
import 'dentition_by.dart';
import 'mouth_dentition.dart';
import 'mouth_writing.dart';
import 'tooth_diagnosis.dart';
import 'tooth_note.dart';
import 'tooth_number.dart';
import 'tooth_record.dart';
import 'tooth_version.dart';

part 'mouth.g.dart';

@JsonSerializable()
class Mouth {
  const Mouth({
    required this.ageYears,
    required this.dentition,
    required this.dentitionBy,
    required this.dentitions,
    required this.diagnoses,
    required this.milkTeeth,
    required this.notes,
    required this.patientId,
    required this.records,
    required this.timeZone,
    required this.today,
    required this.versions,
    required this.writing,
  });

  factory Mouth.fromJson(Map<String, Object?> json) => _$MouthFromJson(json);

  final int ageYears;
  final Dentition dentition;
  final DentitionBy dentitionBy;
  final List<MouthDentition> dentitions;
  final List<ToothDiagnosis> diagnoses;
  final List<ToothNumber> milkTeeth;
  final List<ToothNote> notes;
  final String patientId;
  final List<ToothRecord> records;
  final String timeZone;
  final String today;
  final List<ToothVersion> versions;
  @JsonKey(includeIfNull: true)
  final MouthWriting? writing;

  Map<String, Object?> toJson() => _$MouthToJson(this);
}
