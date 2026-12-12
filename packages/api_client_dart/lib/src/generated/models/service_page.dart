// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'service.dart';

part 'service_page.g.dart';

@JsonSerializable()
class ServicePage {
  const ServicePage({
    required this.items,
    required this.nextCursor,
    required this.total,
  });

  factory ServicePage.fromJson(Map<String, Object?> json) =>
      _$ServicePageFromJson(json);

  final List<Service> items;
  @JsonKey(includeIfNull: true)
  final String? nextCursor;
  final int total;

  Map<String, Object?> toJson() => _$ServicePageToJson(this);
}
