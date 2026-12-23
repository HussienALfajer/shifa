// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'print_layouts.dart';
import 'save_branch_print.dart';
import 'save_branding.dart';

part 'save_print_settings_request.g.dart';

@JsonSerializable()
class SavePrintSettingsRequest {
  const SavePrintSettingsRequest({
    required this.branches,
    required this.branding,
    required this.expectVersion,
    required this.layouts,
  });

  factory SavePrintSettingsRequest.fromJson(Map<String, Object?> json) =>
      _$SavePrintSettingsRequestFromJson(json);

  final List<SaveBranchPrint> branches;
  final SaveBranding branding;
  final int expectVersion;
  final PrintLayouts layouts;

  Map<String, Object?> toJson() => _$SavePrintSettingsRequestToJson(this);
}
