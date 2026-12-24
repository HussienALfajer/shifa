// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'rx_quantity.g.dart';

@JsonSerializable()
class RxQuantity {
  const RxQuantity({required this.computed, required this.value});

  factory RxQuantity.fromJson(Map<String, Object?> json) =>
      _$RxQuantityFromJson(json);

  final bool computed;
  @JsonKey(includeIfNull: true)
  final int? value;

  Map<String, Object?> toJson() => _$RxQuantityToJson(this);
}
