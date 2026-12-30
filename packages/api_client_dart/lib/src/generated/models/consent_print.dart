// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'page_data.dart';
import 'page_images.dart';

part 'consent_print.g.dart';

@JsonSerializable()
class ConsentPrint {
  const ConsentPrint({required this.images, required this.page});

  factory ConsentPrint.fromJson(Map<String, Object?> json) =>
      _$ConsentPrintFromJson(json);

  @JsonKey(includeIfNull: true)
  final PageImages? images;
  final PageData page;

  Map<String, Object?> toJson() => _$ConsentPrintToJson(this);
}
