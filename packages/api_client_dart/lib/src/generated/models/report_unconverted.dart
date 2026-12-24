// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';

part 'report_unconverted.g.dart';

@JsonSerializable()
class ReportUnconverted {
  const ReportUnconverted({
    required this.amount,
    required this.count,
    required this.figure,
  });

  factory ReportUnconverted.fromJson(Map<String, Object?> json) =>
      _$ReportUnconvertedFromJson(json);

  final Money amount;
  final int count;
  final String figure;

  Map<String, Object?> toJson() => _$ReportUnconvertedToJson(this);
}
