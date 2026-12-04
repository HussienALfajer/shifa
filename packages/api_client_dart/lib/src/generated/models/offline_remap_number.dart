// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'offline_remap_number.g.dart';

@JsonSerializable()
class OfflineRemapNumber {
  const OfflineRemapNumber({required this.from, required this.to});

  factory OfflineRemapNumber.fromJson(Map<String, Object?> json) =>
      _$OfflineRemapNumberFromJson(json);

  final int from;
  final int to;

  Map<String, Object?> toJson() => _$OfflineRemapNumberToJson(this);
}
