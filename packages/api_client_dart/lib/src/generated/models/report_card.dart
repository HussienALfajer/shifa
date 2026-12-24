// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'report_figure.dart';
import 'report_key.dart';
import 'report_point.dart';

part 'report_card.g.dart';

@JsonSerializable()
class ReportCard {
  const ReportCard({
    required this.figure,
    required this.key,
    required this.series,
  });

  factory ReportCard.fromJson(Map<String, Object?> json) =>
      _$ReportCardFromJson(json);

  @JsonKey(includeIfNull: true)
  final ReportFigure? figure;
  final ReportKey key;
  final List<ReportPoint> series;

  Map<String, Object?> toJson() => _$ReportCardToJson(this);
}
