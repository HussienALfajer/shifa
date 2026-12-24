// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'report_attention.dart';
import 'report_card.dart';
import 'reports_home_statements.dart';

part 'reports_home.g.dart';

@JsonSerializable()
class ReportsHome {
  const ReportsHome({
    required this.attention,
    required this.cards,
    required this.currency,
    required this.generatedAt,
    required this.month,
    required this.statements,
    required this.timeZone,
  });

  factory ReportsHome.fromJson(Map<String, Object?> json) =>
      _$ReportsHomeFromJson(json);

  final List<ReportAttention> attention;
  final List<ReportCard> cards;
  final BillingCurrency currency;
  final DateTime generatedAt;
  final String month;
  @JsonKey(includeIfNull: true)
  final ReportsHomeStatements? statements;
  final String timeZone;

  Map<String, Object?> toJson() => _$ReportsHomeToJson(this);
}
