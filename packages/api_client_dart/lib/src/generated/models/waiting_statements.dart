// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'statement_head.dart';

part 'waiting_statements.g.dart';

@JsonSerializable()
class WaitingStatements {
  const WaitingStatements({required this.items});

  factory WaitingStatements.fromJson(Map<String, Object?> json) =>
      _$WaitingStatementsFromJson(json);

  final List<StatementHead> items;

  Map<String, Object?> toJson() => _$WaitingStatementsToJson(this);
}
