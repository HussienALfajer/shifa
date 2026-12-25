// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'app_link.dart';
import 'app_link_attempt.dart';

part 'app_link_card.g.dart';

@JsonSerializable()
class AppLinkCard {
  const AppLinkCard({
    required this.appQr,
    required this.attempt,
    required this.items,
    required this.mergedFrom,
    required this.provenPhone,
    required this.turned18On,
  });

  factory AppLinkCard.fromJson(Map<String, Object?> json) =>
      _$AppLinkCardFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? appQr;
  @JsonKey(includeIfNull: true)
  final AppLinkAttempt? attempt;
  final List<AppLink> items;
  @JsonKey(includeIfNull: true)
  final int? mergedFrom;
  @JsonKey(includeIfNull: true)
  final String? provenPhone;
  @JsonKey(includeIfNull: true)
  final String? turned18On;

  Map<String, Object?> toJson() => _$AppLinkCardToJson(this);
}
