// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'offline_rejected_code.dart';

part 'offline_rejected.g.dart';

@JsonSerializable()
class OfflineRejected {
  const OfflineRejected({required this.code});

  factory OfflineRejected.fromJson(Map<String, Object?> json) =>
      _$OfflineRejectedFromJson(json);

  final OfflineRejectedCode code;

  Map<String, Object?> toJson() => _$OfflineRejectedToJson(this);
}
