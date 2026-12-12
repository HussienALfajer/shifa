// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'discount_kind.dart';

part 'discount_input.g.dart';

@JsonSerializable()
class DiscountInput {
  const DiscountInput({required this.kind, required this.value});

  factory DiscountInput.fromJson(Map<String, Object?> json) =>
      _$DiscountInputFromJson(json);

  final DiscountKind kind;
  final String value;

  Map<String, Object?> toJson() => _$DiscountInputToJson(this);
}
