// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'app_link_card.dart';

part 'app_links.g.dart';

@JsonSerializable()
class AppLinks {
  const AppLinks({
    required this.card,
    required this.count,
    required this.linked,
  });

  factory AppLinks.fromJson(Map<String, Object?> json) =>
      _$AppLinksFromJson(json);

  @JsonKey(includeIfNull: true)
  final AppLinkCard? card;
  @JsonKey(includeIfNull: true)
  final int? count;
  final bool linked;

  Map<String, Object?> toJson() => _$AppLinksToJson(this);
}
