// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';
import 'statement_month.dart';
import 'statement_state.dart';

part 'my_statement_head.g.dart';

@JsonSerializable()
class MyStatementHead {
  const MyStatementHead({
    required this.month,
    required this.paid,
    required this.remaining,
    required this.share,
    required this.state,
  });

  factory MyStatementHead.fromJson(Map<String, Object?> json) =>
      _$MyStatementHeadFromJson(json);

  final StatementMonth month;
  final Money paid;
  final Money remaining;
  final Money share;
  final StatementState state;

  Map<String, Object?> toJson() => _$MyStatementHeadToJson(this);
}
