// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'rx_quantity_input.g.dart';

@JsonSerializable()
class RxQuantityInput {
  const RxQuantityInput({required this.computed, required this.value});

  factory RxQuantityInput.fromJson(Map<String, Object?> json) =>
      _$RxQuantityInputFromJson(json);

  final bool computed;
  @JsonKey(includeIfNull: true)
  final int? value;

  Map<String, Object?> toJson() => _$RxQuantityInputToJson(this);
}
