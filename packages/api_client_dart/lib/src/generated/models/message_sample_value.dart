// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'message_placeholder_key.dart';

part 'message_sample_value.g.dart';

@JsonSerializable()
class MessageSampleValue {
  const MessageSampleValue({required this.key, required this.value});

  factory MessageSampleValue.fromJson(Map<String, Object?> json) =>
      _$MessageSampleValueFromJson(json);

  final MessagePlaceholderKey key;
  final String value;

  Map<String, Object?> toJson() => _$MessageSampleValueToJson(this);
}
