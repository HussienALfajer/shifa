// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'seen_allergies.dart';
import 'signing_choice.dart';

part 'issue_report_request.g.dart';

@JsonSerializable()
class IssueReportRequest {
  const IssueReportRequest({
    required this.commandId,
    required this.expectVersion,
    required this.signing,
    this.seen,
    this.showInApp,
  });

  factory IssueReportRequest.fromJson(Map<String, Object?> json) =>
      _$IssueReportRequestFromJson(json);

  final String commandId;
  final int expectVersion;
  @JsonKey(includeIfNull: false)
  final SeenAllergies? seen;
  @JsonKey(includeIfNull: false)
  final bool? showInApp;
  final SigningChoice signing;

  Map<String, Object?> toJson() => _$IssueReportRequestToJson(this);
}
