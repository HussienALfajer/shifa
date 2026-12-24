// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';

part 'approve_statement_request.g.dart';

@JsonSerializable()
class ApproveStatementRequest {
  const ApproveStatementRequest({
    required this.commandId,
    required this.expectTotal,
    this.acceptNoRule,
  });

  factory ApproveStatementRequest.fromJson(Map<String, Object?> json) =>
      _$ApproveStatementRequestFromJson(json);

  @JsonKey(includeIfNull: false)
  final bool? acceptNoRule;
  final String commandId;
  final Money expectTotal;

  Map<String, Object?> toJson() => _$ApproveStatementRequestToJson(this);
}
