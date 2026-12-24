// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'live_statement.g.dart';

@JsonSerializable()
class LiveStatement {
  const LiveStatement({required this.liveForDoctor, required this.memberId});

  factory LiveStatement.fromJson(Map<String, Object?> json) =>
      _$LiveStatementFromJson(json);

  final bool liveForDoctor;
  final String memberId;

  Map<String, Object?> toJson() => _$LiveStatementToJson(this);
}
