// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';
import 'payout_source.dart';

part 'payout.g.dart';

@JsonSerializable()
class Payout {
  const Payout({
    required this.amount,
    required this.at,
    required this.baseEquivalent,
    required this.byName,
    required this.fraction,
    required this.id,
    required this.note,
    required this.rate,
    required this.reversedBy,
    required this.reverses,
    required this.sessionId,
    required this.source,
  });

  factory Payout.fromJson(Map<String, Object?> json) => _$PayoutFromJson(json);

  final Money amount;
  final DateTime at;
  final Money baseEquivalent;
  @JsonKey(includeIfNull: true)
  final String? byName;
  final Money fraction;
  final String id;
  @JsonKey(includeIfNull: true)
  final String? note;
  final String rate;
  @JsonKey(includeIfNull: true)
  final String? reversedBy;
  @JsonKey(includeIfNull: true)
  final String? reverses;
  @JsonKey(includeIfNull: true)
  final String? sessionId;
  final PayoutSource source;

  Map<String, Object?> toJson() => _$PayoutToJson(this);
}
