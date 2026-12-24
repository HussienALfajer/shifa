// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'statement_approval.g.dart';

@JsonSerializable()
class StatementApproval {
  const StatementApproval({required this.at, required this.byName});

  factory StatementApproval.fromJson(Map<String, Object?> json) =>
      _$StatementApprovalFromJson(json);

  final DateTime at;
  @JsonKey(includeIfNull: true)
  final String? byName;

  Map<String, Object?> toJson() => _$StatementApprovalToJson(this);
}
