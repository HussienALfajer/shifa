// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'offline_remap_token.g.dart';

@JsonSerializable()
class OfflineRemapToken {
  const OfflineRemapToken({required this.from, required this.to});

  factory OfflineRemapToken.fromJson(Map<String, Object?> json) =>
      _$OfflineRemapTokenFromJson(json);

  final String from;
  final String to;

  Map<String, Object?> toJson() => _$OfflineRemapTokenToJson(this);
}
