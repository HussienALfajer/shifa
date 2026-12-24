// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'today_counts.dart';
import 'today_doctor.dart';
import 'today_document.dart';

part 'today_documents.g.dart';

@JsonSerializable()
class TodayDocuments {
  const TodayDocuments({
    required this.counts,
    required this.doctors,
    required this.items,
    required this.timeZone,
  });

  factory TodayDocuments.fromJson(Map<String, Object?> json) =>
      _$TodayDocumentsFromJson(json);

  final TodayCounts counts;
  final List<TodayDoctor> doctors;
  final List<TodayDocument> items;
  final String timeZone;

  Map<String, Object?> toJson() => _$TodayDocumentsToJson(this);
}
