// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'next_free.dart';

part 'public_next_item.g.dart';

@JsonSerializable()
class PublicNextItem {
  const PublicNextItem({
    required this.branchSlug,
    required this.next,
    required this.slug,
  });

  factory PublicNextItem.fromJson(Map<String, Object?> json) =>
      _$PublicNextItemFromJson(json);

  final String branchSlug;
  final NextFree next;
  final String slug;

  Map<String, Object?> toJson() => _$PublicNextItemToJson(this);
}
