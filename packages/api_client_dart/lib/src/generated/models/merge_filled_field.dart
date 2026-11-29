// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'merge_filled_field.g.dart';

@JsonSerializable()
class MergeFilledField {
  const MergeFilledField({required this.key, required this.label});

  factory MergeFilledField.fromJson(Map<String, Object?> json) =>
      _$MergeFilledFieldFromJson(json);

  final String key;
  final String label;

  Map<String, Object?> toJson() => _$MergeFilledFieldToJson(this);
}
