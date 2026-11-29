// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'merge_choices.dart';
import 'merge_stamps.dart';

part 'patient_merge_request.g.dart';

@JsonSerializable()
class PatientMergeRequest {
  const PatientMergeRequest({
    required this.choices,
    required this.expectedUpdatedAt,
    required this.otherId,
  });

  factory PatientMergeRequest.fromJson(Map<String, Object?> json) =>
      _$PatientMergeRequestFromJson(json);

  final MergeChoices choices;
  final MergeStamps expectedUpdatedAt;
  final String otherId;

  Map<String, Object?> toJson() => _$PatientMergeRequestToJson(this);
}
