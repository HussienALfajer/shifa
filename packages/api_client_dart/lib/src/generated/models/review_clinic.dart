// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'review_clinic.g.dart';

@JsonSerializable()
class ReviewClinic {
  const ReviewClinic({required this.id, required this.name});

  factory ReviewClinic.fromJson(Map<String, Object?> json) =>
      _$ReviewClinicFromJson(json);

  final String id;
  final String name;

  Map<String, Object?> toJson() => _$ReviewClinicToJson(this);
}
