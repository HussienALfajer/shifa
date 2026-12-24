// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'verification_counts.g.dart';

@JsonSerializable()
class VerificationCounts {
  const VerificationCounts({
    required this.all,
    required this.licences,
    required this.places,
    required this.waiting,
  });

  factory VerificationCounts.fromJson(Map<String, Object?> json) =>
      _$VerificationCountsFromJson(json);

  final int all;
  final int licences;
  final int places;
  final int waiting;

  Map<String, Object?> toJson() => _$VerificationCountsToJson(this);
}
