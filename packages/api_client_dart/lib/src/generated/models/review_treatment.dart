// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'tooth_number.dart';

part 'review_treatment.g.dart';

@JsonSerializable()
class ReviewTreatment {
  const ReviewTreatment({
    required this.count,
    required this.doctorName,
    required this.name,
    required this.planId,
    required this.planName,
    required this.serviceId,
    required this.teeth,
  });

  factory ReviewTreatment.fromJson(Map<String, Object?> json) =>
      _$ReviewTreatmentFromJson(json);

  final int count;
  @JsonKey(includeIfNull: true)
  final String? doctorName;
  @JsonKey(includeIfNull: true)
  final String? name;
  @JsonKey(includeIfNull: true)
  final String? planId;
  @JsonKey(includeIfNull: true)
  final String? planName;
  @JsonKey(includeIfNull: true)
  final String? serviceId;
  final List<ToothNumber> teeth;

  Map<String, Object?> toJson() => _$ReviewTreatmentToJson(this);
}
