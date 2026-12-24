// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'listing_check.dart';

part 'listing.g.dart';

@JsonSerializable()
class Listing {
  const Listing({
    required this.checks,
    required this.listed,
    required this.since,
  });

  factory Listing.fromJson(Map<String, Object?> json) =>
      _$ListingFromJson(json);

  final List<ListingCheck> checks;
  final bool listed;
  @JsonKey(includeIfNull: true)
  final DateTime? since;

  Map<String, Object?> toJson() => _$ListingToJson(this);
}
