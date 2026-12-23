// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'save_note_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SaveNoteRequest _$SaveNoteRequestFromJson(Map<String, dynamic> json) =>
    SaveNoteRequest(
      commandId: json['commandId'] as String,
      deviceTime: DateTime.parse(json['deviceTime'] as String),
      sections: (json['sections'] as List<dynamic>)
          .map((e) => NoteSectionInput.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$SaveNoteRequestToJson(SaveNoteRequest instance) =>
    <String, dynamic>{
      'commandId': instance.commandId,
      'deviceTime': instance.deviceTime.toIso8601String(),
      'sections': instance.sections,
    };
