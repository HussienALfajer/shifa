// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'tooth_note_values.g.dart';

@JsonSerializable()
class ToothNoteValues {
  const ToothNoteValues({required this.text});

  factory ToothNoteValues.fromJson(Map<String, Object?> json) =>
      _$ToothNoteValuesFromJson(json);

  final String text;

  Map<String, Object?> toJson() => _$ToothNoteValuesToJson(this);
}
