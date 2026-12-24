// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';
import 'statement_month.dart';

part 'my_live_statement.g.dart';

@JsonSerializable()
class MyLiveStatement {
  const MyLiveStatement({required this.month, required this.share});

  factory MyLiveStatement.fromJson(Map<String, Object?> json) =>
      _$MyLiveStatementFromJson(json);

  final StatementMonth month;
  final Money share;

  Map<String, Object?> toJson() => _$MyLiveStatementToJson(this);
}
