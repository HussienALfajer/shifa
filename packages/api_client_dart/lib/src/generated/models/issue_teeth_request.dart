// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'signing_choice.dart';
import 'tooth_version.dart';

part 'issue_teeth_request.g.dart';

@JsonSerializable()
class IssueTeethRequest {
  const IssueTeethRequest({
    required this.branchId,
    required this.commandId,
    required this.day,
    required this.signing,
    required this.versions,
  });

  factory IssueTeethRequest.fromJson(Map<String, Object?> json) =>
      _$IssueTeethRequestFromJson(json);

  final String branchId;
  final String commandId;
  final String day;
  final SigningChoice signing;
  final List<ToothVersion> versions;

  Map<String, Object?> toJson() => _$IssueTeethRequestToJson(this);
}
