// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'patient_state.dart';
import 'sex.dart';

part 'merge_preview_card.g.dart';

@JsonSerializable()
class MergePreviewCard {
  const MergePreviewCard({
    required this.birthDate,
    required this.birthDateEstimated,
    required this.branchName,
    required this.contactPhone,
    required this.createdAt,
    required this.displayName,
    required this.fileNumber,
    required this.id,
    required this.readCount,
    required this.sex,
    required this.state,
  });

  factory MergePreviewCard.fromJson(Map<String, Object?> json) =>
      _$MergePreviewCardFromJson(json);

  final String birthDate;
  final bool birthDateEstimated;
  @JsonKey(includeIfNull: true)
  final String? branchName;
  final String contactPhone;
  final DateTime createdAt;
  final String displayName;
  final int fileNumber;
  final String id;
  final int readCount;
  final Sex sex;
  final PatientState state;

  Map<String, Object?> toJson() => _$MergePreviewCardToJson(this);
}
