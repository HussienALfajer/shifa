// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';

part 'equivalents.g.dart';

@JsonSerializable()
class Equivalents {
  const Equivalents({required this.items, required this.ratesAt});

  factory Equivalents.fromJson(Map<String, Object?> json) =>
      _$EquivalentsFromJson(json);

  final List<Money> items;
  @JsonKey(includeIfNull: true)
  final DateTime? ratesAt;

  Map<String, Object?> toJson() => _$EquivalentsToJson(this);
}
