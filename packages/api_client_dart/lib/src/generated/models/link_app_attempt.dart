// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'person_relation.dart';

part 'link_app_attempt.g.dart';

@JsonSerializable()
class LinkAppAttempt {
  const LinkAppAttempt({
    required this.attemptId,
    required this.commandId,
    required this.idSeen,
    required this.relation,
  });

  factory LinkAppAttempt.fromJson(Map<String, Object?> json) =>
      _$LinkAppAttemptFromJson(json);

  final String attemptId;
  final String commandId;
  final bool idSeen;
  final PersonRelation relation;

  Map<String, Object?> toJson() => _$LinkAppAttemptToJson(this);
}
