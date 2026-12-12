// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'count_note_input.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CountNoteInput _$CountNoteInputFromJson(Map<String, dynamic> json) =>
    CountNoteInput(
      note: json['note'] as String,
      quantity: (json['quantity'] as num).toInt(),
    );

Map<String, dynamic> _$CountNoteInputToJson(CountNoteInput instance) =>
    <String, dynamic>{'note': instance.note, 'quantity': instance.quantity};
