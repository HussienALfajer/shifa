// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'branch_place.dart';
import 'geo_pin.dart';
import 'place_check.dart';

part 'branch.g.dart';

@JsonSerializable()
class Branch {
  const Branch({
    required this.address,
    required this.archivedAt,
    required this.area,
    required this.city,
    required this.id,
    required this.landmark,
    required this.memberCount,
    required this.name,
    required this.phone,
    required this.pin,
    required this.placeCheck,
    required this.publicPhone,
    required this.timeZone,
    required this.updatedAt,
  });

  factory Branch.fromJson(Map<String, Object?> json) => _$BranchFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? address;
  @JsonKey(includeIfNull: true)
  final DateTime? archivedAt;
  @JsonKey(includeIfNull: true)
  final BranchPlace? area;
  @JsonKey(includeIfNull: true)
  final BranchPlace? city;
  final String id;
  @JsonKey(includeIfNull: true)
  final String? landmark;
  final int memberCount;
  final String name;
  @JsonKey(includeIfNull: true)
  final String? phone;
  @JsonKey(includeIfNull: true)
  final GeoPin? pin;
  @JsonKey(includeIfNull: true)
  final PlaceCheck? placeCheck;
  @JsonKey(includeIfNull: true)
  final String? publicPhone;
  final String timeZone;
  final DateTime updatedAt;

  Map<String, Object?> toJson() => _$BranchToJson(this);
}
