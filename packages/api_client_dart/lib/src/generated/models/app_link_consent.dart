// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'consent_way.dart';

part 'app_link_consent.g.dart';

@JsonSerializable()
class AppLinkConsent {
  const AppLinkConsent({
    required this.at,
    required this.byName,
    required this.way,
  });

  factory AppLinkConsent.fromJson(Map<String, Object?> json) =>
      _$AppLinkConsentFromJson(json);

  final DateTime at;
  @JsonKey(includeIfNull: true)
  final String? byName;
  final ConsentWay way;

  Map<String, Object?> toJson() => _$AppLinkConsentToJson(this);
}
