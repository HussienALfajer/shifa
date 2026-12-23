// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'branch_print.g.dart';

@JsonSerializable()
class BranchPrint {
  const BranchPrint({
    required this.footer,
    required this.id,
    required this.name,
    required this.secondLine,
  });

  factory BranchPrint.fromJson(Map<String, Object?> json) =>
      _$BranchPrintFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? footer;
  final String id;
  final String name;
  @JsonKey(includeIfNull: true)
  final String? secondLine;

  Map<String, Object?> toJson() => _$BranchPrintToJson(this);
}
