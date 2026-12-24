// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'play_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlayList _$PlayListFromJson(Map<String, dynamic> json) => PlayList(
  clips: (json['clips'] as Map<String, dynamic>).map(
    (k, e) => MapEntry(k, PlayListClip.fromJson(e as Map<String, dynamic>)),
  ),
  packVersion: json['packVersion'] as String,
);

Map<String, dynamic> _$PlayListToJson(PlayList instance) => <String, dynamic>{
  'clips': instance.clips,
  'packVersion': instance.packVersion,
};
