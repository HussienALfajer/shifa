// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'recent_patient.dart';

part 'recent_patients.g.dart';

@JsonSerializable()
class RecentPatients {
  const RecentPatients({required this.items});

  factory RecentPatients.fromJson(Map<String, Object?> json) =>
      _$RecentPatientsFromJson(json);

  final List<RecentPatient> items;

  Map<String, Object?> toJson() => _$RecentPatientsToJson(this);
}
