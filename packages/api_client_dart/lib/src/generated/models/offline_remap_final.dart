// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'offline_remap_final.g.dart';

@JsonSerializable()
class OfflineRemapFinal {
  const OfflineRemapFinal({required this.from, required this.to});

  factory OfflineRemapFinal.fromJson(Map<String, Object?> json) =>
      _$OfflineRemapFinalFromJson(json);

  final int from;
  final String to;

  Map<String, Object?> toJson() => _$OfflineRemapFinalToJson(this);
}
