// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'statement_open_session.g.dart';

@JsonSerializable()
class StatementOpenSession {
  const StatementOpenSession({
    required this.branchDay,
    required this.memberName,
    required this.sessionId,
  });

  factory StatementOpenSession.fromJson(Map<String, Object?> json) =>
      _$StatementOpenSessionFromJson(json);

  final String branchDay;
  @JsonKey(includeIfNull: true)
  final String? memberName;
  final String sessionId;

  Map<String, Object?> toJson() => _$StatementOpenSessionToJson(this);
}
