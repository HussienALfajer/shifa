// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'public_site_origin.dart';

part 'clinic_public_address.g.dart';

@JsonSerializable()
class ClinicPublicAddress {
  const ClinicPublicAddress({
    required this.address,
    required this.redirectsUntil,
    required this.site,
    required this.version,
  });

  factory ClinicPublicAddress.fromJson(Map<String, Object?> json) =>
      _$ClinicPublicAddressFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? address;
  @JsonKey(includeIfNull: true)
  final DateTime? redirectsUntil;
  final PublicSiteOrigin site;
  final int version;

  Map<String, Object?> toJson() => _$ClinicPublicAddressToJson(this);
}
