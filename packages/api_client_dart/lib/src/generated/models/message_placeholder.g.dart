// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'message_placeholder.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MessagePlaceholder _$MessagePlaceholderFromJson(Map<String, dynamic> json) =>
    MessagePlaceholder(
      key: $enumDecode(_$MessagePlaceholderKeyEnumMap, json['key']),
      requiredValue: json['required'] as bool,
    );

Map<String, dynamic> _$MessagePlaceholderToJson(MessagePlaceholder instance) =>
    <String, dynamic>{'key': instance.key, 'required': instance.requiredValue};

const _$MessagePlaceholderKeyEnumMap = {
  MessagePlaceholderKey.name: 'name',
  MessagePlaceholderKey.day: 'day',
  MessagePlaceholderKey.time: 'time',
  MessagePlaceholderKey.newTime: 'new_time',
  MessagePlaceholderKey.doctor: 'doctor',
  MessagePlaceholderKey.clinic: 'clinic',
  MessagePlaceholderKey.branch: 'branch',
  MessagePlaceholderKey.branchPhone: 'branch_phone',
};
