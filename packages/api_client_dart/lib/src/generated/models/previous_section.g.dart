// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'previous_section.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PreviousSection _$PreviousSectionFromJson(Map<String, dynamic> json) =>
    PreviousSection(
      copiedFrom: SectionCopiedFrom.fromJson(
        json['copiedFrom'] as Map<String, dynamic>,
      ),
      text: json['text'] as String,
    );

Map<String, dynamic> _$PreviousSectionToJson(PreviousSection instance) =>
    <String, dynamic>{'copiedFrom': instance.copiedFrom, 'text': instance.text};
