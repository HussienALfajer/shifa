// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'poster_doctor.dart';
import 'public_site_origin.dart';

part 'public_poster.g.dart';

@JsonSerializable()
class PublicPoster {
  const PublicPoster({
    required this.address,
    required this.clinicName,
    required this.doctors,
    required this.phone,
    required this.site,
  });

  factory PublicPoster.fromJson(Map<String, Object?> json) =>
      _$PublicPosterFromJson(json);

  final String address;
  final String clinicName;
  final List<PosterDoctor> doctors;
  @JsonKey(includeIfNull: true)
  final String? phone;
  final PublicSiteOrigin site;

  Map<String, Object?> toJson() => _$PublicPosterToJson(this);
}
