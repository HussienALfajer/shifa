// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'already_decided.g.dart';

@JsonSerializable()
class AlreadyDecided {
  const AlreadyDecided({required this.at, required this.byName});

  factory AlreadyDecided.fromJson(Map<String, Object?> json) =>
      _$AlreadyDecidedFromJson(json);

  final DateTime at;
  @JsonKey(includeIfNull: true)
  final String? byName;

  Map<String, Object?> toJson() => _$AlreadyDecidedToJson(this);
}
