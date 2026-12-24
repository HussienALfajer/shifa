// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'voice_pack_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VoicePackList _$VoicePackListFromJson(Map<String, dynamic> json) =>
    VoicePackList(
      items: (json['items'] as List<dynamic>)
          .map((e) => VoicePackHead.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$VoicePackListToJson(VoicePackList instance) =>
    <String, dynamic>{'items': instance.items};
