// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'app_link_act.dart';
import 'app_link_consent.dart';
import 'app_linked_by.dart';
import 'chart_file.dart';
import 'chart_file_why.dart';
import 'person_relation.dart';

part 'app_link.g.dart';

@JsonSerializable()
class AppLink {
  const AppLink({
    required this.allowed,
    required this.consent,
    required this.file,
    required this.holderName,
    required this.id,
    required this.linkedBy,
    required this.otherPhone,
    required this.phoneChangedAt,
    required this.phoneTail,
    required this.relation,
    required this.since,
    required this.version,
    required this.why,
  });

  factory AppLink.fromJson(Map<String, Object?> json) =>
      _$AppLinkFromJson(json);

  final List<AppLinkAct> allowed;
  @JsonKey(includeIfNull: true)
  final AppLinkConsent? consent;
  final ChartFile file;
  @JsonKey(includeIfNull: true)
  final String? holderName;
  final String id;
  final AppLinkedBy linkedBy;
  final bool otherPhone;
  @JsonKey(includeIfNull: true)
  final DateTime? phoneChangedAt;
  @JsonKey(includeIfNull: true)
  final String? phoneTail;
  final PersonRelation relation;
  final DateTime since;
  final int version;
  @JsonKey(includeIfNull: true)
  final ChartFileWhy? why;

  Map<String, Object?> toJson() => _$AppLinkToJson(this);
}
