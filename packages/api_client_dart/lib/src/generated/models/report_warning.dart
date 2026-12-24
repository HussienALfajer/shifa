// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'report_warning_key.dart';

part 'report_warning.g.dart';

@JsonSerializable()
class ReportWarning {
  const ReportWarning({required this.agents, required this.key});

  factory ReportWarning.fromJson(Map<String, Object?> json) =>
      _$ReportWarningFromJson(json);

  final List<String> agents;
  final ReportWarningKey key;

  Map<String, Object?> toJson() => _$ReportWarningToJson(this);
}
