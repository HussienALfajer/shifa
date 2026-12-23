// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'save_branch_print.g.dart';

@JsonSerializable()
class SaveBranchPrint {
  const SaveBranchPrint({
    required this.footer,
    required this.id,
    required this.secondLine,
  });

  factory SaveBranchPrint.fromJson(Map<String, Object?> json) =>
      _$SaveBranchPrintFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? footer;
  final String id;
  @JsonKey(includeIfNull: true)
  final String? secondLine;

  Map<String, Object?> toJson() => _$SaveBranchPrintToJson(this);
}
