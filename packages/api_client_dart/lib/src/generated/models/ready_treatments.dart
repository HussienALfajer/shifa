// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'ready_treatment.dart';

part 'ready_treatments.g.dart';

@JsonSerializable()
class ReadyTreatments {
  const ReadyTreatments({required this.items});

  factory ReadyTreatments.fromJson(Map<String, Object?> json) =>
      _$ReadyTreatmentsFromJson(json);

  final List<ReadyTreatment> items;

  Map<String, Object?> toJson() => _$ReadyTreatmentsToJson(this);
}
