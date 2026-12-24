// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'public_next_item.dart';

part 'public_next_list.g.dart';

@JsonSerializable()
class PublicNextList {
  const PublicNextList({required this.doctors});

  factory PublicNextList.fromJson(Map<String, Object?> json) =>
      _$PublicNextListFromJson(json);

  final List<PublicNextItem> doctors;

  Map<String, Object?> toJson() => _$PublicNextListToJson(this);
}
