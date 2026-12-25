// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'app_link_attempt.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AppLinkAttempt _$AppLinkAttemptFromJson(Map<String, dynamic> json) =>
    AppLinkAttempt(
      at: DateTime.parse(json['at'] as String),
      id: json['id'] as String,
      mismatch: $enumDecode(_$AppLinkMismatchEnumMap, json['mismatch']),
      phoneTail: json['phoneTail'] as String,
      samePhone: json['samePhone'] as bool,
    );

Map<String, dynamic> _$AppLinkAttemptToJson(AppLinkAttempt instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'id': instance.id,
      'mismatch': instance.mismatch,
      'phoneTail': instance.phoneTail,
      'samePhone': instance.samePhone,
    };

const _$AppLinkMismatchEnumMap = {
  AppLinkMismatch.birthYear: 'birth_year',
  AppLinkMismatch.sex: 'sex',
};
