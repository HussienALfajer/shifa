// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'sex.dart';

part 'app_answer_patient.g.dart';

@JsonSerializable()
class AppAnswerPatient {
  const AppAnswerPatient({
    required this.fileNumber,
    required this.id,
    required this.name,
    required this.sex,
  });

  factory AppAnswerPatient.fromJson(Map<String, Object?> json) =>
      _$AppAnswerPatientFromJson(json);

  final int fileNumber;
  final String id;
  @JsonKey(includeIfNull: true)
  final String? name;
  final Sex sex;

  Map<String, Object?> toJson() => _$AppAnswerPatientToJson(this);
}
