// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'messaging_attention_state.dart';

part 'messaging_attention.g.dart';

@JsonSerializable()
class MessagingAttention {
  const MessagingAttention({
    required this.clinicId,
    required this.name,
    required this.since,
    required this.state,
  });

  factory MessagingAttention.fromJson(Map<String, Object?> json) =>
      _$MessagingAttentionFromJson(json);

  final String clinicId;
  final String name;
  final DateTime since;
  final MessagingAttentionState state;

  Map<String, Object?> toJson() => _$MessagingAttentionToJson(this);
}
