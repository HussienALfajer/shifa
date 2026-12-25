// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'hidden_parts.dart';
import 'listing.dart';

part 'profile_clinic.g.dart';

@JsonSerializable()
class ProfileClinic {
  const ProfileClinic({
    required this.agreed,
    required this.clinicId,
    required this.hiddenByClinic,
    required this.listing,
    required this.name,
    required this.onlineBookings,
    required this.page,
  });

  factory ProfileClinic.fromJson(Map<String, Object?> json) =>
      _$ProfileClinicFromJson(json);

  final bool agreed;
  final String clinicId;
  final HiddenParts hiddenByClinic;
  final Listing listing;
  final String name;
  final int onlineBookings;
  @JsonKey(includeIfNull: true)
  final String? page;

  Map<String, Object?> toJson() => _$ProfileClinicToJson(this);
}
