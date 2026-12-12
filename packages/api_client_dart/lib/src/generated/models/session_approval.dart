// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'session_approval.g.dart';

@JsonSerializable()
class SessionApproval {
  const SessionApproval({
    required this.at,
    required this.byName,
    required this.note,
  });

  factory SessionApproval.fromJson(Map<String, Object?> json) =>
      _$SessionApprovalFromJson(json);

  final DateTime at;
  @JsonKey(includeIfNull: true)
  final String? byName;
  final String note;

  Map<String, Object?> toJson() => _$SessionApprovalToJson(this);
}
