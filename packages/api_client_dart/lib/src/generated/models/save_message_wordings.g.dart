// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'save_message_wordings.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SaveMessageWordings _$SaveMessageWordingsFromJson(Map<String, dynamic> json) =>
    SaveMessageWordings(
      commandId: json['commandId'] as String,
      expectVersion: (json['expectVersion'] as num).toInt(),
      items: (json['items'] as List<dynamic>).map((e) => e as String).toList(),
    );

Map<String, dynamic> _$SaveMessageWordingsToJson(
  SaveMessageWordings instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'expectVersion': instance.expectVersion,
  'items': instance.items,
};
