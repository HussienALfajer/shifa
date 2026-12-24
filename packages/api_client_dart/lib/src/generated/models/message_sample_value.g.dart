// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'message_sample_value.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MessageSampleValue _$MessageSampleValueFromJson(Map<String, dynamic> json) =>
    MessageSampleValue(
      key: $enumDecode(_$MessagePlaceholderKeyEnumMap, json['key']),
      value: json['value'] as String,
    );

Map<String, dynamic> _$MessageSampleValueToJson(MessageSampleValue instance) =>
    <String, dynamic>{'key': instance.key, 'value': instance.value};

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
