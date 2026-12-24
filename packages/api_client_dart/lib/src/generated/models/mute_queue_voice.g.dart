// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'mute_queue_voice.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MuteQueueVoice _$MuteQueueVoiceFromJson(Map<String, dynamic> json) =>
    MuteQueueVoice(
      branchId: json['branchId'] as String,
      minutes: (json['minutes'] as num?)?.toInt(),
      off: json['off'] as bool?,
      restOfDay: json['restOfDay'] as bool?,
    );

Map<String, dynamic> _$MuteQueueVoiceToJson(MuteQueueVoice instance) =>
    <String, dynamic>{
      'branchId': instance.branchId,
      'minutes': ?instance.minutes,
      'off': ?instance.off,
      'restOfDay': ?instance.restOfDay,
    };
