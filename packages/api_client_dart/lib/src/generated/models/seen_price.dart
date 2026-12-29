// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';

part 'seen_price.g.dart';

@JsonSerializable()
class SeenPrice {
  const SeenPrice({required this.id, required this.net});

  factory SeenPrice.fromJson(Map<String, Object?> json) =>
      _$SeenPriceFromJson(json);

  final String id;
  final Money net;

  Map<String, Object?> toJson() => _$SeenPriceToJson(this);
}
