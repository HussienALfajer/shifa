// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'geo_pin.dart';

part 'booking_branch.g.dart';

@JsonSerializable()
class BookingBranch {
  const BookingBranch({
    required this.address,
    required this.landmark,
    required this.name,
    required this.phone,
    required this.pin,
    required this.slug,
    required this.timeZone,
  });

  factory BookingBranch.fromJson(Map<String, Object?> json) =>
      _$BookingBranchFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? address;
  @JsonKey(includeIfNull: true)
  final String? landmark;
  final String name;
  @JsonKey(includeIfNull: true)
  final String? phone;
  @JsonKey(includeIfNull: true)
  final GeoPin? pin;
  @JsonKey(includeIfNull: true)
  final String? slug;
  final String timeZone;

  Map<String, Object?> toJson() => _$BookingBranchToJson(this);
}
