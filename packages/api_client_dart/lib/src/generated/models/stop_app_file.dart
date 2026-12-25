// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'stop_app_file.g.dart';

@JsonSerializable()
class StopAppFile {
  const StopAppFile({required this.commandId, required this.expectVersion});

  factory StopAppFile.fromJson(Map<String, Object?> json) =>
      _$StopAppFileFromJson(json);

  final String commandId;
  final int expectVersion;

  Map<String, Object?> toJson() => _$StopAppFileToJson(this);
}
