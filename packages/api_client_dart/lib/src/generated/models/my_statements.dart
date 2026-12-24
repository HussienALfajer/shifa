// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'my_live_statement.dart';
import 'my_statement_head.dart';

part 'my_statements.g.dart';

@JsonSerializable()
class MyStatements {
  const MyStatements({required this.items, required this.live});

  factory MyStatements.fromJson(Map<String, Object?> json) =>
      _$MyStatementsFromJson(json);

  final List<MyStatementHead> items;
  @JsonKey(includeIfNull: true)
  final MyLiveStatement? live;

  Map<String, Object?> toJson() => _$MyStatementsToJson(this);
}
