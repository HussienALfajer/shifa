// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'count_note_input.g.dart';

@JsonSerializable()
class CountNoteInput {
  const CountNoteInput({required this.note, required this.quantity});

  factory CountNoteInput.fromJson(Map<String, Object?> json) =>
      _$CountNoteInputFromJson(json);

  final String note;
  final int quantity;

  Map<String, Object?> toJson() => _$CountNoteInputToJson(this);
}
