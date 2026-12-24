// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'link_platform_number.g.dart';

@JsonSerializable()
class LinkPlatformNumber {
  const LinkPlatformNumber({required this.commandId});

  factory LinkPlatformNumber.fromJson(Map<String, Object?> json) =>
      _$LinkPlatformNumberFromJson(json);

  final String commandId;

  Map<String, Object?> toJson() => _$LinkPlatformNumberToJson(this);
}
