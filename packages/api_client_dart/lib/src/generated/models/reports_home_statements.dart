// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'reports_home_statements.g.dart';

@JsonSerializable()
class ReportsHomeStatements {
  const ReportsHomeStatements({required this.waiting});

  factory ReportsHomeStatements.fromJson(Map<String, Object?> json) =>
      _$ReportsHomeStatementsFromJson(json);

  final int waiting;

  Map<String, Object?> toJson() => _$ReportsHomeStatementsToJson(this);
}
