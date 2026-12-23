// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'rx_free_text.g.dart';

@JsonSerializable()
class RxFreeText {
  const RxFreeText({required this.instruction, required this.name});

  factory RxFreeText.fromJson(Map<String, Object?> json) =>
      _$RxFreeTextFromJson(json);

  final String instruction;
  final String name;

  Map<String, Object?> toJson() => _$RxFreeTextToJson(this);
}
