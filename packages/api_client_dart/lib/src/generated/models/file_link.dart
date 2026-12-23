// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'file_link.g.dart';

@JsonSerializable()
class FileLink {
  const FileLink({required this.expiresAt, required this.url});

  factory FileLink.fromJson(Map<String, Object?> json) =>
      _$FileLinkFromJson(json);

  final DateTime expiresAt;
  final String url;

  Map<String, Object?> toJson() => _$FileLinkToJson(this);
}
