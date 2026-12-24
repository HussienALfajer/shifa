// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'start_voice_pack_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StartVoicePackRequest _$StartVoicePackRequestFromJson(
  Map<String, dynamic> json,
) => StartVoicePackRequest(
  sha256: json['sha256'] as String,
  size: (json['size'] as num).toInt(),
);

Map<String, dynamic> _$StartVoicePackRequestToJson(
  StartVoicePackRequest instance,
) => <String, dynamic>{'sha256': instance.sha256, 'size': instance.size};
