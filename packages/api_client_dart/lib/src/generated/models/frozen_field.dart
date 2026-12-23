// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'frozen_field.g.dart';

@JsonSerializable()
class FrozenField {
  const FrozenField({required this.label, required this.value});

  factory FrozenField.fromJson(Map<String, Object?> json) =>
      _$FrozenFieldFromJson(json);

  final String label;
  final String value;

  Map<String, Object?> toJson() => _$FrozenFieldToJson(this);
}
