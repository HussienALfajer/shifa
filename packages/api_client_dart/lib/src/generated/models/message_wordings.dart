// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'message_event.dart';
import 'message_placeholder.dart';
import 'message_sample_value.dart';

part 'message_wordings.g.dart';

@JsonSerializable()
class MessageWordings {
  const MessageWordings({
    required this.event,
    required this.items,
    required this.maxLength,
    required this.original,
    required this.placeholders,
    required this.sample,
    required this.version,
  });

  factory MessageWordings.fromJson(Map<String, Object?> json) =>
      _$MessageWordingsFromJson(json);

  final MessageEvent event;
  final List<String> items;
  final int maxLength;
  final List<String> original;
  final List<MessagePlaceholder> placeholders;
  final List<MessageSampleValue> sample;
  final int version;

  Map<String, Object?> toJson() => _$MessageWordingsToJson(this);
}
