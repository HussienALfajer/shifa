// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'geo_pin.dart';
import 'open_now.dart';
import 'public_hours.dart';

part 'public_branch.g.dart';

@JsonSerializable()
class PublicBranch {
  const PublicBranch({
    required this.address,
    required this.city,
    required this.hours,
    required this.landmark,
    required this.name,
    required this.openNow,
    required this.phone,
    required this.pin,
    required this.slug,
    required this.timeZone,
  });

  factory PublicBranch.fromJson(Map<String, Object?> json) =>
      _$PublicBranchFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? address;
  @JsonKey(includeIfNull: true)
  final String? city;
  final List<PublicHours> hours;
  @JsonKey(includeIfNull: true)
  final String? landmark;
  final String name;
  @JsonKey(includeIfNull: true)
  final OpenNow? openNow;
  @JsonKey(includeIfNull: true)
  final String? phone;
  @JsonKey(includeIfNull: true)
  final GeoPin? pin;
  final String slug;
  final String timeZone;

  Map<String, Object?> toJson() => _$PublicBranchToJson(this);
}
