// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'voice_pack_head.dart';

part 'voice_pack_list.g.dart';

@JsonSerializable()
class VoicePackList {
  const VoicePackList({required this.items});

  factory VoicePackList.fromJson(Map<String, Object?> json) =>
      _$VoicePackListFromJson(json);

  final List<VoicePackHead> items;

  Map<String, Object?> toJson() => _$VoicePackListToJson(this);
}
