// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'dentition.dart';
import 'dentition_by.dart';
import 'mouth_dentition.dart';
import 'mouth_merge.dart';
import 'mouth_settlement.dart';
import 'tooth_diagnosis.dart';
import 'tooth_note.dart';
import 'tooth_number.dart';
import 'tooth_question.dart';
import 'tooth_record.dart';
import 'tooth_version.dart';

part 'mouth_part.g.dart';

@JsonSerializable()
class MouthPart {
  const MouthPart({
    required this.dentition,
    required this.dentitionBy,
    required this.dentitions,
    required this.diagnoses,
    required this.merges,
    required this.milkTeeth,
    required this.notes,
    required this.records,
    required this.settle,
    required this.settlements,
    required this.versions,
  });

  factory MouthPart.fromJson(Map<String, Object?> json) =>
      _$MouthPartFromJson(json);

  final Dentition dentition;
  final DentitionBy dentitionBy;
  final List<MouthDentition> dentitions;
  final List<ToothDiagnosis> diagnoses;
  final List<MouthMerge> merges;
  final List<ToothNumber> milkTeeth;
  final List<ToothNote> notes;
  final List<ToothRecord> records;
  final List<ToothQuestion> settle;
  final List<MouthSettlement> settlements;
  final List<ToothVersion> versions;

  Map<String, Object?> toJson() => _$MouthPartToJson(this);
}
