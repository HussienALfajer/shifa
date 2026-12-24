// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'voice_pack_change_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VoicePackChangeRequest _$VoicePackChangeRequestFromJson(
  Map<String, dynamic> json,
) => VoicePackChangeRequest(
  expectedUpdatedAt: DateTime.parse(json['expectedUpdatedAt'] as String),
);

Map<String, dynamic> _$VoicePackChangeRequestToJson(
  VoicePackChangeRequest instance,
) => <String, dynamic>{
  'expectedUpdatedAt': instance.expectedUpdatedAt.toIso8601String(),
};
