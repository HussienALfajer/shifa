// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'print_layout.dart';

part 'print_layouts.g.dart';

@JsonSerializable()
class PrintLayouts {
  const PrintLayouts({required this.prescription, required this.report});

  factory PrintLayouts.fromJson(Map<String, Object?> json) =>
      _$PrintLayoutsFromJson(json);

  final PrintLayout prescription;
  final PrintLayout report;

  Map<String, Object?> toJson() => _$PrintLayoutsToJson(this);
}
