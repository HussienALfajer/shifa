// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'branch_print.dart';
import 'branding.dart';
import 'print_layouts.dart';

part 'print_settings.g.dart';

@JsonSerializable()
class PrintSettings {
  const PrintSettings({
    required this.branches,
    required this.branding,
    required this.layouts,
    required this.version,
  });

  factory PrintSettings.fromJson(Map<String, Object?> json) =>
      _$PrintSettingsFromJson(json);

  final List<BranchPrint> branches;
  final Branding branding;
  final PrintLayouts layouts;
  final int version;

  Map<String, Object?> toJson() => _$PrintSettingsToJson(this);
}
