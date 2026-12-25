// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'online_blocked.g.dart';

@JsonSerializable()
class OnlineBlocked {
  const OnlineBlocked({required this.at, required this.byName});

  factory OnlineBlocked.fromJson(Map<String, Object?> json) =>
      _$OnlineBlockedFromJson(json);

  final DateTime at;
  @JsonKey(includeIfNull: true)
  final String? byName;

  Map<String, Object?> toJson() => _$OnlineBlockedToJson(this);
}
