// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'fee_service.dart';
import 'moved_from.dart';
import 'public_page_check.dart';
import 'public_page_doctor.dart';
import 'public_page_state.dart';
import 'public_site_origin.dart';

part 'public_page.g.dart';

@JsonSerializable()
class PublicPage {
  const PublicPage({
    required this.address,
    required this.checks,
    required this.doctors,
    required this.movedFrom,
    required this.onlineBookings,
    required this.services,
    required this.site,
    required this.state,
    required this.version,
  });

  factory PublicPage.fromJson(Map<String, Object?> json) =>
      _$PublicPageFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? address;
  final List<PublicPageCheck> checks;
  final List<PublicPageDoctor> doctors;
  @JsonKey(includeIfNull: true)
  final MovedFrom? movedFrom;
  final int onlineBookings;
  final List<FeeService> services;
  final PublicSiteOrigin site;
  final PublicPageState state;
  final int version;

  Map<String, Object?> toJson() => _$PublicPageToJson(this);
}
