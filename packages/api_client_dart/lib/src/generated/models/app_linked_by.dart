// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'app_link_by.dart';

part 'app_linked_by.g.dart';

@JsonSerializable()
class AppLinkedBy {
  const AppLinkedBy({required this.how, required this.name});

  factory AppLinkedBy.fromJson(Map<String, Object?> json) =>
      _$AppLinkedByFromJson(json);

  final AppLinkBy how;
  @JsonKey(includeIfNull: true)
  final String? name;

  Map<String, Object?> toJson() => _$AppLinkedByToJson(this);
}
