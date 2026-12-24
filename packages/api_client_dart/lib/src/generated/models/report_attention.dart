// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';
import 'report_attention_key.dart';
import 'report_key.dart';

part 'report_attention.g.dart';

@JsonSerializable()
class ReportAttention {
  const ReportAttention({
    required this.amount,
    required this.count,
    required this.key,
    required this.report,
  });

  factory ReportAttention.fromJson(Map<String, Object?> json) =>
      _$ReportAttentionFromJson(json);

  @JsonKey(includeIfNull: true)
  final Money? amount;
  final int count;
  final ReportAttentionKey key;
  @JsonKey(includeIfNull: true)
  final ReportKey? report;

  Map<String, Object?> toJson() => _$ReportAttentionToJson(this);
}
