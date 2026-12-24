// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'public_page_check_key.dart';

part 'public_page_check.g.dart';

@JsonSerializable()
class PublicPageCheck {
  const PublicPageCheck({required this.key, required this.ok});

  factory PublicPageCheck.fromJson(Map<String, Object?> json) =>
      _$PublicPageCheckFromJson(json);

  final PublicPageCheckKey key;
  final bool ok;

  Map<String, Object?> toJson() => _$PublicPageCheckToJson(this);
}
