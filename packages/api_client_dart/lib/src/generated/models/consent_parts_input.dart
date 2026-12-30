// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'consent_parts_input.g.dart';

@JsonSerializable()
class ConsentPartsInput {
  const ConsentPartsInput({
    required this.alternatives,
    required this.benefits,
    required this.risks,
    required this.what,
    required this.without,
  });

  factory ConsentPartsInput.fromJson(Map<String, Object?> json) =>
      _$ConsentPartsInputFromJson(json);

  final String alternatives;
  final String benefits;
  final String risks;
  final String what;
  final String without;

  Map<String, Object?> toJson() => _$ConsentPartsInputToJson(this);
}
