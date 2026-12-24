// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'listing_check_key.dart';
import 'listing_detail.dart';

part 'listing_check.g.dart';

@JsonSerializable()
class ListingCheck {
  const ListingCheck({
    required this.detail,
    required this.key,
    required this.ok,
  });

  factory ListingCheck.fromJson(Map<String, Object?> json) =>
      _$ListingCheckFromJson(json);

  @JsonKey(includeIfNull: true)
  final ListingDetail? detail;
  final ListingCheckKey key;
  final bool ok;

  Map<String, Object?> toJson() => _$ListingCheckToJson(this);
}
