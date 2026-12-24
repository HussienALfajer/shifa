// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'messaging_stopped_all.g.dart';

@JsonSerializable()
class MessagingStoppedAll {
  const MessagingStoppedAll({
    required this.at,
    required this.reason,
    required this.stopped,
  });

  factory MessagingStoppedAll.fromJson(Map<String, Object?> json) =>
      _$MessagingStoppedAllFromJson(json);

  @JsonKey(includeIfNull: true)
  final DateTime? at;
  @JsonKey(includeIfNull: true)
  final String? reason;
  final bool stopped;

  Map<String, Object?> toJson() => _$MessagingStoppedAllToJson(this);
}
