// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'message_placeholder_key.dart';

part 'message_placeholder.g.dart';

@JsonSerializable()
class MessagePlaceholder {
  const MessagePlaceholder({required this.key, required this.requiredValue});

  factory MessagePlaceholder.fromJson(Map<String, Object?> json) =>
      _$MessagePlaceholderFromJson(json);

  final MessagePlaceholderKey key;

  /// The name has been replaced because it contains a keyword. Original name: `required`.
  @JsonKey(name: 'required')
  final bool requiredValue;

  Map<String, Object?> toJson() => _$MessagePlaceholderToJson(this);
}
